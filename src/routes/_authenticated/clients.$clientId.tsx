import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { FormError } from "@/components/auth-card";
import { ClientFormDialog, DeleteClientDialog } from "@/components/client-dialogs";
import { ClientNotFound, EmptyState, PageError, PageLoading } from "@/components/page-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  clientKeys,
  clientOptions,
  createProject,
  createTask,
  decisionsOptions,
  meetingsOptions,
  projectsOptions,
  requirementsOptions,
  setTaskDone,
  tasksOptions,
  type TaskInput,
} from "@/lib/clients";
import { dueState, formatDate, showProjectPicker, todayISO } from "@/lib/task-rules";
import { cn } from "@/lib/utils";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TABS = ["tasks", "decisions", "requirements", "meetings"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/_authenticated/clients/$clientId")({
  validateSearch: z.object({ tab: z.string().optional() }),
  loader: async ({ context: { queryClient }, params: { clientId } }) => {
    if (!UUID.test(clientId)) throw notFound();
    const [client] = await Promise.all([
      queryClient.ensureQueryData(clientOptions(clientId)),
      queryClient.ensureQueryData(projectsOptions(clientId)),
      queryClient.ensureQueryData(tasksOptions(clientId)),
      queryClient.ensureQueryData(decisionsOptions(clientId)),
      queryClient.ensureQueryData(requirementsOptions(clientId)),
      queryClient.ensureQueryData(meetingsOptions(clientId)),
    ]);
    // Also the result for another user's client: the database returns no row for it.
    if (!client) throw notFound();
  },
  head: () => ({
    meta: [{ title: "Client — ClientLoop AI" }, { name: "robots", content: "noindex" }],
  }),
  pendingComponent: () => <PageLoading label="Loading client" />,
  errorComponent: PageError,
  notFoundComponent: ClientNotFound,
  component: ClientDetailPage,
});

function ClientDetailPage() {
  const { clientId } = Route.useParams();
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: client } = useSuspenseQuery(clientOptions(clientId));
  const { data: projects } = useSuspenseQuery(projectsOptions(clientId));
  const { data: tasks } = useSuspenseQuery(tasksOptions(clientId));
  const { data: decisions } = useSuspenseQuery(decisionsOptions(clientId));
  const { data: requirements } = useSuspenseQuery(requirementsOptions(clientId));
  const { data: meetings } = useSuspenseQuery(meetingsOptions(clientId));
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [addingProject, setAddingProject] = useState(false);
  const [addingTask, setAddingTask] = useState(false);

  if (!client) return null;
  const activeTab: Tab = TABS.find((t) => t === tab) ?? "tasks";
  const openTasks = tasks.filter((t) => t.status === "open").length;

  return (
    <section className="mx-auto max-w-3xl">
      <Link
        to="/clients"
        className="inline-flex items-center gap-1 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Clients
      </Link>

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight text-foreground">
              {client.name}
            </h1>
            {client.is_sample ? (
              <Badge variant="secondary" className="shrink-0">
                Sample
              </Badge>
            ) : null}
          </div>
          <p className="mt-1 truncate text-sm text-muted-foreground">
            {[client.contact_name, client.email].filter(Boolean).join(" · ") ||
              "No contact details"}
          </p>
        </div>
        <div className="flex shrink-0 gap-1">
          <Button
            variant="outline"
            size="icon"
            aria-label="Edit client"
            onClick={() => setEditing(true)}
          >
            <Pencil aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Delete client"
            onClick={() => setDeleting(true)}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="mt-6 rounded-xl border bg-card p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <h2 className="text-sm font-semibold text-foreground">Projects</h2>
          <Button variant="outline" size="sm" onClick={() => setAddingProject(true)}>
            <Plus aria-hidden="true" />
            Add project
          </Button>
        </div>
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Projects">
          {projects.map((project) => (
            <li
              key={project.id}
              className="max-w-full truncate rounded-md bg-muted px-2.5 py-1 text-sm text-foreground"
            >
              {project.name}
            </li>
          ))}
        </ul>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(next) => void navigate({ to: ".", search: { tab: next }, replace: true })}
        className="mt-6"
      >
        <TabsList className="h-auto w-full justify-start overflow-x-auto">
          <TabsTrigger value="tasks">Tasks ({openTasks})</TabsTrigger>
          <TabsTrigger value="decisions">Decisions ({decisions.length})</TabsTrigger>
          <TabsTrigger value="requirements">Requirements ({requirements.length})</TabsTrigger>
          <TabsTrigger value="meetings">Meetings ({meetings.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="tasks" className="mt-4">
          <div className="mb-3 flex justify-end">
            <Button size="sm" onClick={() => setAddingTask(true)}>
              <Plus aria-hidden="true" />
              Add task
            </Button>
          </div>
          {tasks.length === 0 ? (
            <EmptyState
              title="No tasks yet"
              note="Add a task by hand, or save a meeting for this client to get tasks from your notes."
            />
          ) : (
            <TaskList tasks={tasks} projects={projects} />
          )}
        </TabsContent>

        <TabsContent value="decisions" className="mt-4">
          {decisions.length === 0 ? (
            <EmptyState
              title="No decisions yet"
              note="Decisions appear here after you save a meeting for this client."
            />
          ) : (
            <ul className="space-y-3">
              {decisions.map((item) => (
                <ItemCard
                  key={item.id}
                  text={item.text}
                  quote={item.source_quote}
                  meetingId={item.meeting_id}
                  meetingDate={item.meetings?.meeting_date ?? null}
                />
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="requirements" className="mt-4">
          {requirements.length === 0 ? (
            <EmptyState
              title="No requirements yet"
              note="Requirements appear here after you save a meeting for this client."
            />
          ) : (
            <ul className="space-y-3">
              {requirements.map((item) => (
                <ItemCard
                  key={item.id}
                  text={item.text}
                  label={item.type === "change" ? "Change" : "New"}
                  quote={item.source_quote}
                  meetingId={item.meeting_id}
                  meetingDate={item.meetings?.meeting_date ?? null}
                />
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="meetings" className="mt-4">
          {meetings.length === 0 ? (
            <EmptyState
              title="No meetings yet"
              note="Meetings you save for this client appear here."
            />
          ) : (
            <ul className="space-y-3">
              {meetings.map((meeting) => (
                <li key={meeting.id} className="rounded-xl border bg-card p-4">
                  <Link
                    to="/meetings/$meetingId"
                    params={{ meetingId: meeting.id }}
                    className="rounded-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Meeting on {formatDate(meeting.meeting_date)}
                  </Link>
                  {meeting.summary ? (
                    <p className="mt-1 line-clamp-2 whitespace-pre-line text-sm text-muted-foreground">
                      {meeting.summary}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      <ClientFormDialog open={editing} onOpenChange={setEditing} client={client} />
      <DeleteClientDialog
        client={deleting ? client : null}
        onOpenChange={setDeleting}
        beforeRefresh={async () => {
          await navigate({ to: "/clients", replace: true });
        }}
      />
      <Dialog open={addingProject} onOpenChange={setAddingProject}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add project</DialogTitle>
            <DialogDescription>
              Use projects to keep separate pieces of work for {client.name} apart.
            </DialogDescription>
          </DialogHeader>
          <ProjectForm clientId={clientId} onDone={() => setAddingProject(false)} />
        </DialogContent>
      </Dialog>
      <Dialog open={addingTask} onOpenChange={setAddingTask}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add task</DialogTitle>
            <DialogDescription>Add a task for {client.name} by hand.</DialogDescription>
          </DialogHeader>
          <TaskForm clientId={clientId} projects={projects} onDone={() => setAddingTask(false)} />
        </DialogContent>
      </Dialog>
    </section>
  );
}

type Project = { id: string; name: string; is_default: boolean };
type Task = {
  id: string;
  title: string;
  due_date: string | null;
  priority: string;
  status: string;
  project_id: string;
  meeting_id: string | null;
  meetings: { meeting_date: string } | null;
};

function MeetingLink({
  meetingId,
  meetingDate,
}: {
  meetingId: string;
  meetingDate: string | null;
}) {
  return (
    <Link
      to="/meetings/$meetingId"
      params={{ meetingId }}
      className="rounded-sm text-primary underline-offset-4 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
    >
      {meetingDate ? `From meeting on ${formatDate(meetingDate)}` : "From meeting"}
    </Link>
  );
}

function ItemCard({
  text,
  label,
  quote,
  meetingId,
  meetingDate,
}: {
  text: string;
  label?: string;
  quote: string | null;
  meetingId: string;
  meetingDate: string | null;
}) {
  return (
    <li className="rounded-xl border bg-card p-4">
      <p className="whitespace-pre-line text-sm text-foreground">
        {label ? (
          <Badge variant="secondary" className="mr-2 align-middle">
            {label}
          </Badge>
        ) : null}
        {text}
      </p>
      {quote ? (
        <blockquote className="mt-2 whitespace-pre-line border-l-2 pl-3 text-sm text-muted-foreground">
          {quote}
        </blockquote>
      ) : null}
      <p className="mt-2 text-sm">
        <MeetingLink meetingId={meetingId} meetingDate={meetingDate} />
      </p>
    </li>
  );
}

function TaskList({ tasks, projects }: { tasks: Task[]; projects: Project[] }) {
  const queryClient = useQueryClient();
  const today = todayISO();
  const withProject = showProjectPicker(projects);

  const toggle = useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) => setTaskDone(id, done),
    onSuccess: (_data, { done }) => {
      toast.success(done ? "Task marked as done" : "Task reopened");
    },
    onError: () => toast.error("We couldn't update this task. Please try again."),
    onSettled: () => queryClient.invalidateQueries({ queryKey: clientKeys.all }),
  });

  // Open tasks first, earliest due date first, undated last; finished tasks at the bottom.
  const sorted = [...tasks].sort((a, b) => {
    if (a.status !== b.status) return a.status === "open" ? -1 : 1;
    return (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999");
  });

  return (
    <ul className="space-y-2">
      {sorted.map((task) => {
        const done = task.status === "done";
        const state = dueState(task.due_date, today);
        const pending = toggle.isPending && toggle.variables.id === task.id;
        return (
          <li
            key={task.id}
            className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl border bg-card p-4"
          >
            <Checkbox
              className="mt-0.5"
              checked={done}
              disabled={pending}
              aria-label={done ? `Reopen "${task.title}"` : `Mark "${task.title}" as done`}
              onCheckedChange={(checked) => toggle.mutate({ id: task.id, done: checked === true })}
            />
            <div className="min-w-0">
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
                {withProject ? (
                  <span>{projects.find((p) => p.id === task.project_id)?.name}</span>
                ) : null}
                {task.meeting_id ? (
                  <MeetingLink
                    meetingId={task.meeting_id}
                    meetingDate={task.meetings?.meeting_date ?? null}
                  />
                ) : (
                  <span>Added by hand</span>
                )}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function ProjectForm({ clientId, onDone }: { clientId: string; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () => createProject(clientId, name.trim()),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: clientKeys.detail(clientId) });
      toast.success("Project added");
      onDone();
    },
    onError: () => setError("We couldn't add this project. Please try again."),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Enter a project name.");
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="project-name">Project name</Label>
        <Input
          id="project-name"
          required
          maxLength={200}
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <FormError message={error} />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Adding…" : "Add project"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function TaskForm({
  clientId,
  projects,
  onDone,
}: {
  clientId: string;
  projects: Project[];
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const defaultProject = projects.find((p) => p.is_default) ?? projects[0];
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<TaskInput["priority"]>("medium");
  const [projectId, setProjectId] = useState(defaultProject?.id ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () =>
      createTask({
        client_id: clientId,
        project_id: projectId,
        title: title.trim(),
        due_date: dueDate || null,
        priority,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: clientKeys.all });
      toast.success("Task added");
      onDone();
    },
    onError: () => setError("We couldn't add this task. Please try again."),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim()) return setError("Enter what needs to be done.");
    if (!projectId) return setError("This client has no project to file the task under.");
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="task-title">Task</Label>
        <Input
          id="task-title"
          required
          maxLength={500}
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="task-due">Due date (optional)</Label>
          <Input
            id="task-due"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="task-priority">Priority</Label>
          <Select
            value={priority}
            onValueChange={(v) => setPriority(v === "low" || v === "high" ? v : "medium")}
          >
            <SelectTrigger id="task-priority">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="low">Low</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="high">High</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      {showProjectPicker(projects) ? (
        <div className="space-y-2">
          <Label htmlFor="task-project">Project</Label>
          <Select value={projectId} onValueChange={setProjectId}>
            <SelectTrigger id="task-project">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
      <FormError message={error} />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Adding…" : "Add task"}
        </Button>
      </DialogFooter>
    </form>
  );
}
