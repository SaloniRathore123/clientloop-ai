// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { parseExtraction, runExtraction } from "@/lib/extraction.server";
import { quoteFound } from "@/lib/meeting-rules";

const notes = "Call with Acme.\nPlease send the   revised QUOTE by Friday.";

const answer = JSON.stringify({
  client_id: "someone-elses-client",
  client_name: "Acme",
  summary: "A call.",
  tasks: [
    { title: "Send quote", due_date: null, priority: "medium", source_quote: "send the revised quote" },
    { title: "Book venue", due_date: null, priority: "medium", source_quote: "book the venue" },
  ],
  decisions: [],
  requirements: [],
});

describe("quote check", () => {
  it("finds a quote regardless of letter case and spacing", () => {
    expect(quoteFound("send the revised quote", notes)).toBe(true);
  });

  it("rejects a quote that is not in the notes, and an empty one", () => {
    expect(quoteFound("send the invoice", notes)).toBe(false);
    expect(quoteFound("  ", notes)).toBe(false);
  });

  it("flags only the item whose quote is missing and drops an unknown client id", () => {
    const result = parseExtraction(answer, notes, [{ id: "mine", name: "Zed", contact_name: null }]);
    expect(result.tasks.map((t) => t.quoteVerified)).toEqual([true, false]);
    expect(result.clientId).toBeNull();
  });
});

describe("a failed extraction", () => {
  it.each([
    ["the AI call fails", () => Promise.reject(new Error("boom"))],
    ["the answer cannot be read", () => Promise.resolve("not json")],
  ])("does not count when %s, and returns no items", async (_name, callModel) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const release = vi.fn(() => Promise.resolve());
    const result = await runExtraction(
      { reserve: async () => ({ usageId: "u1", limit: 5 }), release, callModel },
      notes,
      [],
    );
    expect(result.ok).toBe(false);
    expect(result).not.toHaveProperty("extraction");
    expect(release).toHaveBeenCalledWith("u1");
  });

  it("never calls the AI once the limit is reached", async () => {
    const callModel = vi.fn(() => Promise.resolve(answer));
    const result = await runExtraction(
      { reserve: async () => ({ usageId: null, limit: 5 }), release: vi.fn(), callModel },
      notes,
      [],
    );
    expect(result).toMatchObject({ ok: false, reason: "limit" });
    expect(callModel).not.toHaveBeenCalled();
  });
});
