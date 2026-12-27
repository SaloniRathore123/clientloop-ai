import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { callModel, runExtraction, type ExtractResult } from "@/lib/extraction.server";
import { extractInputSchema, quoteFound, saveInputSchema } from "@/lib/meeting-rules";

export const extractMeeting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => extractInputSchema.parse(input))
  .handler(async ({ data, context }): Promise<ExtractResult> => {
    // Read as the signed-in user, never taken from the browser.
    const clients = await context.supabase
      .from("clients")
      .select("id, name, contact_name")
      .order("name")
      .order("id")
      .limit(500);
    if (clients.error) {
      console.error("extraction: could not load clients", { code: clients.error.code });
      return {
        ok: false,
        reason: "failed",
        message: "We couldn't load your clients, so the notes were not sent to the AI.",
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return runExtraction(
      {
        reserve: async () => {
          const result = await supabaseAdmin.rpc("reserve_extraction", {
            p_user_id: context.userId,
          });
          if (result.error) throw new Error("reserve_extraction failed");
          const row = result.data as { usage_id: string | null; limit: number };
          return { usageId: row.usage_id, limit: row.limit };
        },
        release: async (usageId) => {
          const result = await supabaseAdmin
            .from("ai_usage")
            .delete()
            .eq("id", usageId)
            .eq("user_id", context.userId);
          if (result.error) throw new Error("releasing the usage record failed");
        },
        callModel: () => callModel(data, clients.data),
      },
      data.notes,
      clients.data,
    );
  });

export type SaveResult =
  | { ok: true; meetingId: string; clientId: string }
  | { ok: false; message: string };

export const saveMeeting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => saveInputSchema.parse(input))
  .handler(async ({ data, context }): Promise<SaveResult> => {
    // Checked again here: a quote that isn't in the notes is never stored as a quote.
    const quote = (value: string | null) => (quoteFound(value, data.notes) ? value : null);

    const result = await context.supabase.rpc("save_meeting", {
      p_meeting: {
        id: data.meetingId,
        client_id: data.client.kind === "existing" ? data.client.id : null,
        project_id: data.client.kind === "existing" ? data.client.projectId : null,
        new_client_name: data.client.kind === "new" ? data.client.name : null,
        meeting_date: data.meetingDate,
        notes: data.notes,
        summary: data.summary,
        tasks: data.tasks.map((t) => ({
          title: t.title,
          due_date: t.dueDate,
          priority: t.priority,
          source_quote: quote(t.sourceQuote),
        })),
        decisions: data.decisions.map((d) => ({
          text: d.text,
          source_quote: quote(d.sourceQuote),
        })),
        requirements: data.requirements.map((r) => ({
          text: r.text,
          type: r.type,
          source_quote: quote(r.sourceQuote),
        })),
      },
    });

    if (result.error) {
      const { code, message } = result.error;
      console.error("save_meeting failed", { code });
      return {
        ok: false,
        message:
          message === "client_not_found"
            ? "That client no longer exists. Choose another client and save again."
            : `Nothing was saved: the database rejected the meeting. (Error: ${code || "unknown"})`,
      };
    }
    const saved = result.data as { meeting_id: string; client_id: string };
    return { ok: true, meetingId: saved.meeting_id, clientId: saved.client_id };
  });
