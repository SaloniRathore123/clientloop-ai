// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

// Runs the project's real migrations in an in-memory Postgres; nothing touches the live database.
const db = new PGlite();

const ALICE = "11111111-1111-4111-8111-111111111111";
const BOB = "22222222-2222-4222-8222-222222222222";

async function asUser<T>(userId: string, run: () => Promise<T>): Promise<T> {
  await db.exec(`SET test.uid = '${userId}'; SET ROLE authenticated;`);
  try {
    return await run();
  } finally {
    await db.exec("RESET ROLE; RESET test.uid;");
  }
}

async function reserve(userId: string): Promise<string | null> {
  const { rows } = await db.query<{ r: { usage_id: string | null } }>(
    "SELECT public.reserve_extraction($1) AS r",
    [userId],
  );
  return rows[0]?.r.usage_id ?? null;
}

async function count(table: string): Promise<number> {
  const { rows } = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM public.${table}`);
  return rows[0]?.n ?? 0;
}

const meeting = (id: string, extra: object = {}) => ({
  id,
  client_id: null,
  project_id: null,
  new_client_name: "Acme",
  meeting_date: "2026-12-26",
  notes: "Send the quote.",
  summary: "",
  tasks: [{ title: "Send quote", due_date: null, priority: "medium", source_quote: null }],
  decisions: [{ text: "Go ahead", source_quote: null }],
  requirements: [{ text: "Blue logo", type: "new", source_quote: null }],
  ...extra,
});

const save = (userId: string, body: object) =>
  asUser(userId, () => db.query("SELECT public.save_meeting($1)", [JSON.stringify(body)]));

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
      AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, raw_user_meta_data jsonb);
    GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
  `);
  const folder = "drizzle/migrations";
  for (const file of readdirSync(folder).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(`${folder}/${file}`, "utf8"));
  }
}, 60_000);

describe("monthly extraction limit", () => {
  it("allows 5 a month on Free, and a released (failed) call frees its place", async () => {
    const ids: (string | null)[] = [];
    for (let i = 0; i < 5; i++) ids.push(await reserve(ALICE));
    expect(ids.every(Boolean)).toBe(true);
    expect(await reserve(ALICE)).toBeNull();

    await db.query("DELETE FROM public.ai_usage WHERE id = $1", [ids[0]]);
    expect(await reserve(ALICE)).not.toBeNull();
  });

  it("does not count last month's extractions", async () => {
    await db.query(
      "UPDATE public.ai_usage SET created_at = now() - interval '40 days' WHERE user_id = $1",
      [ALICE],
    );
    expect(await reserve(ALICE)).not.toBeNull();
  });

  it("allows 100 a month on Pro", async () => {
    await reserve(BOB);
    await db.query("UPDATE public.profiles SET plan = 'pro' WHERE user_id = $1", [BOB]);
    await db.query(
      "INSERT INTO public.ai_usage (user_id, kind) SELECT $1, 'extract' FROM generate_series(1, 98)",
      [BOB],
    );
    expect(await reserve(BOB)).not.toBeNull();
    expect(await reserve(BOB)).toBeNull();
  });

  it("cannot be called from the browser", async () => {
    await expect(asUser(ALICE, () => reserve(ALICE))).rejects.toThrow(/permission denied/);
  });
});

describe("saving a meeting", () => {
  const id = "33333333-3333-4333-8333-333333333333";

  it("saves the client, meeting and items once, even when repeated", async () => {
    await save(ALICE, meeting(id));
    await save(ALICE, meeting(id));
    for (const table of ["clients", "projects", "meetings", "tasks", "decisions", "requirements"]) {
      expect([table, await count(table)]).toEqual([table, 1]);
    }
  });

  it("saves nothing when any item is invalid", async () => {
    const bad = meeting("44444444-4444-4444-8444-444444444444", {
      new_client_name: "Half saved",
      requirements: [{ text: "x", type: "wrong", source_quote: null }],
    });
    await expect(save(ALICE, bad)).rejects.toThrow();
    expect(await count("clients")).toBe(1);
    expect(await count("meetings")).toBe(1);
    expect(await count("tasks")).toBe(1);
  });

  it("refuses to file a meeting under another user's client", async () => {
    const { rows } = await db.query<{ id: string }>("SELECT id FROM public.clients");
    const other = meeting("55555555-5555-4555-8555-555555555555", { client_id: rows[0]?.id });
    await expect(save(BOB, other)).rejects.toThrow(/client_not_found/);
    expect(await count("meetings")).toBe(1);
  });
});
