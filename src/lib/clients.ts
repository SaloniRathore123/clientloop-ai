import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

// All reads and writes here run as the signed-in user; the database only returns and
// accepts that user's own rows.

export type ClientInput = { name: string; contact_name: string | null; email: string | null };
export type TaskInput = {
  client_id: string;
  project_id: string;
  title: string;
  due_date: string | null;
  priority: "low" | "medium" | "high";
};

function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error("The request to the database failed.", { cause: result.error });
  return result.data;
}

function rowsOf<T>(result: { data: T[] | null; error: { message: string } | null }): T[] {
  return check(result) ?? [];
}

function countOf(rows: { count: number }[] | null | undefined): number {
  return rows?.[0]?.count ?? 0;
}

export const clientKeys = {
  all: ["clients"] as const,
  list: (today: string) => ["clients", "list", today] as const,
  detail: (id: string) => ["clients", "detail", id] as const,
};

export const clientsListOptions = (today: string) =>
  queryOptions({
    queryKey: clientKeys.list(today),
    queryFn: async () => {
      const rows = rowsOf(
        await supabase
          .from("clients")
          .select(
            "id, name, contact_name, email, is_sample, open_tasks:tasks(count), overdue_tasks:tasks(count)",
          )
          .eq("open_tasks.status", "open")
          .eq("overdue_tasks.status", "open")
          .lt("overdue_tasks.due_date", today)
          .order("name")
          .order("id"),
      );
      return rows.map((row) => ({
        id: row.id,
        name: row.name,
        contact_name: row.contact_name,
        email: row.email,
        is_sample: row.is_sample,
        open: countOf(row.open_tasks),
        overdue: countOf(row.overdue_tasks),
      }));
    },
  });

/** Every client's name, for choosing who a meeting was with. */
export const clientNamesOptions = () =>
  queryOptions({
    queryKey: [...clientKeys.all, "names"] as const,
    queryFn: async () =>
      rowsOf(await supabase.from("clients").select("id, name").order("name").order("id")),
  });

export const clientOptions = (id: string) =>
  queryOptions({
    queryKey: [...clientKeys.detail(id), "client"] as const,
    queryFn: async () =>
      check(
        await supabase
          .from("clients")
          .select("id, name, contact_name, email, is_sample")
          .eq("id", id)
          .maybeSingle(),
      ),
  });

export const projectsOptions = (clientId: string) =>
  queryOptions({
    queryKey: [...clientKeys.detail(clientId), "projects"] as const,
    queryFn: async () =>
      rowsOf(
        await supabase
          .from("projects")
          .select("id, name, is_default")
          .eq("client_id", clientId)
          .order("is_default", { ascending: false })
          .order("created_at")
          .order("id"),
      ),
  });

export const tasksOptions = (clientId: string) =>
  queryOptions({
    queryKey: [...clientKeys.detail(clientId), "tasks"] as const,
    queryFn: async () =>
      rowsOf(
        await supabase
          .from("tasks")
          .select(
            "id, title, due_date, priority, status, project_id, meeting_id, created_at, meetings(meeting_date)",
          )
          .eq("client_id", clientId)
          .order("created_at", { ascending: false })
          .order("id"),
      ),
  });

export const decisionsOptions = (clientId: string) =>
  queryOptions({
    queryKey: [...clientKeys.detail(clientId), "decisions"] as const,
    queryFn: async () =>
      rowsOf(
        await supabase
          .from("decisions")
          .select("id, text, source_quote, meeting_id, meetings(meeting_date)")
          .eq("client_id", clientId)
          .order("created_at", { ascending: false })
          .order("id"),
      ),
  });

export const requirementsOptions = (clientId: string) =>
  queryOptions({
    queryKey: [...clientKeys.detail(clientId), "requirements"] as const,
    queryFn: async () =>
      rowsOf(
        await supabase
          .from("requirements")
          .select("id, text, type, source_quote, meeting_id, meetings(meeting_date)")
          .eq("client_id", clientId)
          .order("created_at", { ascending: false })
          .order("id"),
      ),
  });

export const meetingsOptions = (clientId: string) =>
  queryOptions({
    queryKey: [...clientKeys.detail(clientId), "meetings"] as const,
    queryFn: async () =>
      rowsOf(
        await supabase
          .from("meetings")
          .select("id, meeting_date, summary")
          .eq("client_id", clientId)
          .order("meeting_date", { ascending: false })
          .order("id"),
      ),
  });

export async function createClient(input: ClientInput) {
  return check(await supabase.from("clients").insert(input).select("id").single());
}

export async function updateClient(id: string, input: ClientInput) {
  check(await supabase.from("clients").update(input).eq("id", id).select("id").single());
}

export async function deleteClient(id: string) {
  check(await supabase.from("clients").delete().eq("id", id).select("id").single());
}

export async function createProject(clientId: string, name: string) {
  check(await supabase.from("projects").insert({ client_id: clientId, name }).select("id").single());
}

export async function createTask(input: TaskInput) {
  check(await supabase.from("tasks").insert(input).select("id").single());
}

export async function setTaskDone(id: string, done: boolean) {
  check(
    await supabase
      .from("tasks")
      .update({ status: done ? "done" : "open", completed_at: done ? new Date().toISOString() : null })
      .eq("id", id)
      .select("id")
      .single(),
  );
}
