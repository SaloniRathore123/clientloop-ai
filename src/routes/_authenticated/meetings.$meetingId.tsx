import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

import { PageError, PageLoading } from "@/components/page-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { meetingItemsOptions, meetingOptions } from "@/lib/clients";
import { dueState, formatDate, todayISO } from "@/lib/task-rules";
import { cn } from "@/lib/utils";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/_authenticated/meetings/$meetingId")({
  loader: async ({ context: { queryClient }, params: { meetingId } }) => {
    if (!UUID.test(meetingId)) throw notFound();
    const [meeting] = await Promise.all([
      queryClient.ensureQueryData(meetingOptions(meetingId)),
      queryClient.ensureQueryData(meetingItemsOptions(meetingId)),
    ]);
    // Also the result for another user's meeting: the database returns no row for it.
    if (!meeting) throw notFound();
  },
  head: () => ({
    meta: [{ title: "Meeting — ClientLoop AI" }, { name: "robots", content: "noindex" }],
  }),
  pendingComponent: () => <PageLoading label="Loading meeting" />,
  errorComponent: PageError,
  notFoundComponent: MeetingNotFound,
  component: MeetingPage,
});

function MeetingNotFound() {
  return (
    <section className="mx-auto max-w-3xl">
      <div className="rounded-xl border border-dashed bg-card p-8 text-center">
        <p className="text-sm font-medium text-foreground">Meeting not found</p>
        <p className="mt-1 text-sm text-muted-foreground">
          This meeting doesn't exist or was deleted.
        </p>
        <Button asChild className="mt-4">
          <Link to="/home">Back to home</Link>
        </Button>
      </div>
    </section>
  );
}

function MeetingPage() {
  const { meetingId } = Route.useParams();
  const { data: meeting } = useSuspenseQuery(meetingOptions(meetingId));
  const { data: items } = useSuspenseQuery(meetingItemsOptions(meetingId));
  const today = todayISO();

  if (!meeting) return null;
  const clientName = meeting.clients?.name ?? "Client";

  return (
    <section className="mx-auto max-w-3xl">
      <Link
        to="/clients/$clientId"
        params={{ clientId: meeting.client_id }}
        search={{ tab: "meetings" }}
        className="inline-flex max-w-full items-center gap-1 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{clientName}</span>
      </Link>

      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
        Meeting on {formatDate(meeting.meeting_date)}
      </h1>
      <p className="mt-1 truncate text-sm text-muted-foreground">With {clientName}</p>

      <Block title="Summary">
        {meeting.summary ? (
          <p className="whitespace-pre-line break-words text-sm text-foreground">
            {meeting.summary}
          </p>
        ) : (
          <Empty>No summary was saved for this meeting.</Empty>
        )}
      </Block>

      <Block title={`Tasks (${items.tasks.length})`}>
        {items.tasks.length === 0 ? (
          <Empty>No tasks came out of this meeting.</Empty>
        ) : (
          <ul className="space-y-4">
            {items.tasks.map((task) => {
              const done = task.status === "done";
              const state = dueState(task.due_date, today);
              return (
                <li key={task.id}>
                  <p
                    className={cn(
                      "break-words text-sm font-medium text-foreground",
                      done && "text-muted-foreground line-through",
                    )}
                  >
                    {task.title}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
                    {done ? (
                      <span>Done</span>
                    ) : state === "overdue" && task.due_date ? (
                      <span className="font-medium text-overdue">
                        Overdue · {formatDate(task.due_date)}
                      </span>
                    ) : state === "due-soon" && task.due_date ? (
                      <span className="font-medium text-due-soon">
                        Due soon · {formatDate(task.due_date)}
                      </span>
                    ) : task.due_date ? (
                      <span>Due {formatDate(task.due_date)}</span>
                    ) : (
                      <span>No date</span>
                    )}
                    <span className="first-letter:uppercase">{task.priority} priority</span>
                  </p>
                  <Quote text={task.source_quote} />
                </li>
              );
            })}
          </ul>
        )}
      </Block>

      <Block title={`Decisions (${items.decisions.length})`}>
        {items.decisions.length === 0 ? (
          <Empty>No decisions were recorded.</Empty>
        ) : (
          <ul className="space-y-4">
            {items.decisions.map((item) => (
              <li key={item.id}>
                <p className="whitespace-pre-line break-words text-sm text-foreground">
                  {item.text}
                </p>
                <Quote text={item.source_quote} />
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block title={`Requirements (${items.requirements.length})`}>
        {items.requirements.length === 0 ? (
          <Empty>No requirements were recorded.</Empty>
        ) : (
          <ul className="space-y-4">
            {items.requirements.map((item) => (
              <li key={item.id}>
                <div className="whitespace-pre-line break-words text-sm text-foreground">
                  <Badge variant="secondary" className="mr-2 align-middle">
                    {item.type === "change" ? "Change" : "New"}
                  </Badge>
                  {item.text}
                </div>
                <Quote text={item.source_quote} />
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block title="Original notes">
        <p className="whitespace-pre-wrap break-words text-sm text-foreground">
          {meeting.raw_notes}
        </p>
      </Block>
    </section>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mt-6 rounded-xl border bg-card p-4">
      <h2 className="mb-3 text-sm font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

/** The passage from the notes an item is based on; shown as plain text. */
function Quote({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <blockquote className="mt-2 whitespace-pre-line break-words border-l-2 pl-3 text-sm text-muted-foreground">
      {text}
    </blockquote>
  );
}
