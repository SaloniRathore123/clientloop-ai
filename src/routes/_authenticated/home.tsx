import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardPaste } from "lucide-react";
import { toast } from "sonner";

import { PageError, PageLoading } from "@/components/page-states";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { clientKeys, homeTasksOptions, setTaskDone } from "@/lib/clients";
import { formatDate, groupHomeTasks, todayISO } from "@/lib/task-rules";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/home")({
  loader: async ({ context: { queryClient } }) => {
    await queryClient.ensureQueryData(homeTasksOptions(todayISO()));
  },
  head: () => ({
    meta: [{ title: "Home — ClientLoop AI" }, { name: "robots", content: "noindex" }],
  }),
  pendingComponent: () => <PageLoading label="Loading your tasks" />,
  errorComponent: PageError,
  component: HomePage,
});

type HomeTask = {
  id: string;
  title: string;
  due_date: string | null;
  priority: string;
  client_id: string;
  meeting_id: string | null;
  clients: { name: string } | null;
};

function HomePage() {
  // The user's own calendar date decides what is overdue.
  const today = todayISO();
  const queryClient = useQueryClient();
  const { data: tasks } = useSuspenseQuery(homeTasksOptions(today));
  const groups = groupHomeTasks(tasks, today);
  const total = groups.overdue.length + groups.dueSoon.length + groups.noDate.length;

  const toggle = useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean; title: string }) =>
      setTaskDone(id, done),
    onMutate: async ({ id, done }) => {
      if (!done) return;
      // The task leaves the list at once; a failed save brings it back below.
      const key = homeTasksOptions(today).queryKey;
      await queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData(key, (old) => old?.filter((task) => task.id !== id));
    },
    onSuccess: (_data, { id, done, title }) => {
      if (!done) {
        toast.success("Task reopened");
        return;
      }
      toast.success("Task marked as done", {
        description: title,
        action: { label: "Undo", onClick: () => toggle.mutate({ id, done: false, title }) },
      });
    },
    onError: () => toast.error("We couldn't update this task. Please try again."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: clientKeys.all }),
  });

  const markDone = (task: HomeTask) =>
    toggle.mutate({ id: task.id, done: true, title: task.title });

  return (
    <section className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">Home</h1>

      <Button asChild size="lg" className="mt-6 h-14 w-full text-base sm:w-auto sm:px-8">
        <Link to="/meetings/new">
          <ClipboardPaste aria-hidden="true" />
          Paste meeting notes
        </Link>
      </Button>

      {total === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">
          Nothing is overdue, due in the next 7 days or waiting without a date. Tasks due later are
          on each client's page.
        </p>
      ) : null}

      <TaskSection
        title="Overdue"
        empty="Nothing is overdue."
        tasks={groups.overdue}
        today={today}
        onDone={markDone}
      />
      <TaskSection
        title="Due in next 7 days"
        empty="Nothing is due in the next 7 days."
        tasks={groups.dueSoon}
        today={today}
        onDone={markDone}
      />
      <TaskSection
        title="No date"
        empty="No open tasks without a date."
        tasks={groups.noDate}
        today={today}
        onDone={markDone}
      />
    </section>
  );
}

function TaskSection({
  title,
  empty,
  tasks,
  today,
  onDone,
}: {
  title: string;
  empty: string;
  tasks: HomeTask[];
  today: string;
  onDone: (task: HomeTask) => void;
}) {
  return (
    <section aria-label={title} className="mt-8">
      <h2 className="text-sm font-semibold text-foreground">
        {title} <span className="font-normal text-muted-foreground">({tasks.length})</span>
      </h2>
      {tasks.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {tasks.map((task) => (
            <li
              key={task.id}
              className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl border bg-card p-4"
            >
              <Checkbox
                className="mt-0.5"
                checked={false}
                aria-label={`Mark "${task.title}" as done`}
                onCheckedChange={(checked) => {
                  if (checked === true) onDone(task);
                }}
              />
              <div className="min-w-0">
                <p className="break-words text-sm font-medium text-foreground">{task.title}</p>
                <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
                  <Link
                    to="/clients/$clientId"
                    params={{ clientId: task.client_id }}
                    search={{ tab: "tasks" }}
                    className="max-w-full truncate rounded-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {task.clients?.name ?? "Client"}
                  </Link>
                  <DueLabel dueDate={task.due_date} today={today} />
                  <span className="first-letter:uppercase">{task.priority} priority</span>
                  {task.meeting_id ? (
                    <Link
                      to="/meetings/$meetingId"
                      params={{ meetingId: task.meeting_id }}
                      className="rounded-sm text-primary underline-offset-4 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      From meeting
                    </Link>
                  ) : null}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DueLabel({ dueDate, today }: { dueDate: string | null; today: string }) {
  if (!dueDate) return <span>No date</span>;
  const overdue = dueDate < today;
  return (
    <span className={cn("font-medium", overdue ? "text-overdue" : "text-due-soon")}>
      {overdue ? "Overdue" : dueDate === today ? "Due today" : "Due soon"} · {formatDate(dueDate)}
    </span>
  );
}
