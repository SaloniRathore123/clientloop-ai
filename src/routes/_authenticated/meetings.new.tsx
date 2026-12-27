import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useBlocker } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { MeetingReview, type ReviewedMeeting } from "@/components/meeting-review";
import { PageError, PageLoading } from "@/components/page-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { clientKeys, clientNamesOptions } from "@/lib/clients";
import { NOTES_MAX, isISODate, type Extraction } from "@/lib/meeting-rules";
import { extractMeeting, saveMeeting } from "@/lib/meetings.functions";
import { todayISO } from "@/lib/task-rules";

export const Route = createFileRoute("/_authenticated/meetings/new")({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(clientNamesOptions()),
  head: () => ({
    meta: [{ title: "New meeting — ClientLoop AI" }, { name: "robots", content: "noindex" }],
  }),
  pendingComponent: () => <PageLoading label="Loading new meeting" />,
  errorComponent: PageError,
  component: NewMeetingPage,
});

/** The meeting id is chosen before saving, so saving twice cannot create two meetings. */
type Review = { meetingId: string; extraction: Extraction | null };

function NewMeetingPage() {
  const { data: clients } = useSuspenseQuery(clientNamesOptions());
  const queryClient = useQueryClient();
  const navigate = Route.useNavigate();
  const extract = useServerFn(extractMeeting);
  const save = useServerFn(saveMeeting);
  const [notes, setNotes] = useState("");
  const [meetingDate, setMeetingDate] = useState(() => todayISO());
  const [formError, setFormError] = useState<string | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const saved = useRef(false);

  const dirty = () => !saved.current && (notes.trim() !== "" || review !== null);
  useBlocker({
    shouldBlockFn: () =>
      dirty() && !window.confirm("Leave this page? Your notes and unsaved items will be lost."),
    enableBeforeUnload: dirty,
  });

  const extraction = useMutation({
    mutationFn: async () => {
      const result = await extract({
        data: { notes, meetingDate, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      });
      return result;
    },
    onSuccess: (result) => {
      if (result.ok) {
        setReview({ meetingId: crypto.randomUUID(), extraction: result.extraction });
      }
    },
  });

  const saving = useMutation({
    mutationFn: async (meeting: ReviewedMeeting & { meetingId: string }) => {
      const result = await save({ data: { ...meeting, meetingDate, notes } });
      if (!result.ok) throw new Error(result.message);
      return result;
    },
    onSuccess: async ({ clientId }) => {
      saved.current = true;
      queryClient.removeQueries({ queryKey: clientKeys.detail(clientId) });
      await queryClient.invalidateQueries({ queryKey: clientKeys.all });
      toast.success("Meeting saved");
      await navigate({ to: "/clients/$clientId", params: { clientId }, search: { tab: "tasks" } });
    },
  });

  const extractError = extraction.data && !extraction.data.ok ? extraction.data : null;
  const failure =
    extractError?.message ??
    (extraction.error
      ? `The request didn't reach the app's server: ${extraction.error.message}`
      : null);

  /** Both ways into the review screen need notes and a date. */
  function inputProblem(): string | null {
    if (!notes.trim()) return "Paste your meeting notes first.";
    if (!isISODate(meetingDate)) return "Choose the meeting date.";
    return null;
  }

  function onExtract(e?: FormEvent) {
    e?.preventDefault();
    const problem = inputProblem();
    setFormError(problem);
    if (!problem) extraction.mutate();
  }

  function enterByHand() {
    const problem = inputProblem();
    setFormError(problem);
    if (problem) return;
    extraction.reset();
    setReview({ meetingId: crypto.randomUUID(), extraction: null });
  }

  function backToNotes() {
    if (!window.confirm("Go back? The items on this screen will be discarded.")) return;
    saving.reset();
    extraction.reset();
    setReview(null);
  }

  return (
    <section className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight text-foreground">
        {review ? "Review meeting" : "New meeting"}
      </h1>

      {review ? (
        <MeetingReview
          key={review.meetingId}
          extraction={review.extraction}
          clients={clients}
          saving={saving.isPending || saving.isSuccess}
          saveError={saving.error?.message ?? null}
          onSave={(meeting) => saving.mutate({ ...meeting, meetingId: review.meetingId })}
          onBack={backToNotes}
        />
      ) : (
        <form onSubmit={onExtract} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="meeting-notes">Meeting notes</Label>
            <Textarea
              id="meeting-notes"
              rows={12}
              maxLength={NOTES_MAX}
              readOnly={extraction.isPending}
              className="bg-card"
              placeholder="Paste or type your notes here"
              aria-describedby="notes-count notes-notice"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <p id="notes-count" className="text-right text-xs text-muted-foreground">
              {notes.length.toLocaleString("en")} / {NOTES_MAX.toLocaleString("en")} characters
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="meeting-date">Meeting date</Label>
            <Input
              id="meeting-date"
              type="date"
              className="bg-card sm:w-48"
              readOnly={extraction.isPending}
              value={meetingDate}
              onChange={(e) => setMeetingDate(e.target.value)}
            />
          </div>
          <p id="notes-notice" className="text-sm text-muted-foreground">
            When you press Extract, your notes and client names are sent to an AI service.
          </p>

          {formError ? (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          ) : null}
          {failure && !extraction.isPending ? (
            <div role="alert" className="rounded-xl border border-destructive/30 bg-card p-4">
              <p className="text-sm font-medium text-foreground">
                {extractError?.reason === "limit"
                  ? "Monthly limit reached"
                  : "Extraction didn't work"}
              </p>
              <p className="mt-1 break-words text-sm text-destructive">{failure}</p>
              <p className="mt-1 text-sm text-muted-foreground">Your notes are still here.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {extractError?.reason === "limit" ? null : (
                  <Button type="button" size="sm" onClick={() => onExtract()}>
                    Retry
                  </Button>
                )}
                <Button type="button" size="sm" variant="outline" onClick={enterByHand}>
                  Enter items by hand
                </Button>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={extraction.isPending}>
              {extraction.isPending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : null}
              {extraction.isPending ? "Extracting…" : "Extract"}
            </Button>
            <p role="status" className="text-sm text-muted-foreground">
              {extraction.isPending ? "Reading your notes. This can take up to a minute." : ""}
            </p>
          </div>
        </form>
      )}
    </section>
  );
}
