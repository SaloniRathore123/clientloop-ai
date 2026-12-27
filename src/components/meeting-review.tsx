import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2, TriangleAlert } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";

import { FormError } from "@/components/auth-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { projectsOptions } from "@/lib/clients";
import {
  ITEMS_MAX,
  SUMMARY_MAX,
  TEXT_MAX,
  TITLE_MAX,
  type Extraction,
  type Priority,
  type RequirementType,
  type SaveInput,
} from "@/lib/meeting-rules";
import { showProjectPicker } from "@/lib/task-rules";

type Quoted = { key: string; sourceQuote: string | null; quoteVerified: boolean };
type DraftTask = Quoted & { title: string; dueDate: string; priority: Priority };
type DraftDecision = Quoted & { text: string };
type DraftRequirement = Quoted & { text: string; type: RequirementType };

export type ClientName = { id: string; name: string };
export type ReviewedMeeting = Pick<
  SaveInput,
  "client" | "summary" | "tasks" | "decisions" | "requirements"
>;

const NEW = "new";

const manualItem = () => ({
  key: crypto.randomUUID(),
  sourceQuote: null,
  quoteVerified: true,
});

export function MeetingReview({
  extraction,
  clients,
  saving,
  saveError,
  onSave,
  onBack,
}: {
  /** null when the items are entered by hand. */
  extraction: Extraction | null;
  clients: ClientName[];
  saving: boolean;
  saveError: string | null;
  onSave: (meeting: ReviewedMeeting) => void;
  onBack: () => void;
}) {
  const suggested =
    clients.find((c) => c.id === extraction?.clientId) ??
    clients.find((c) => c.name.toLowerCase() === extraction?.clientName?.toLowerCase());
  const [choice, setChoice] = useState(
    suggested?.id ?? (extraction?.clientName || clients.length === 0 ? NEW : ""),
  );
  const [newName, setNewName] = useState(extraction?.clientName ?? "");
  const [confirmed, setConfirmed] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [summary, setSummary] = useState(extraction?.summary ?? "");
  const [tasks, setTasks] = useState<DraftTask[]>(() =>
    (extraction?.tasks ?? []).map((t) => ({
      ...t,
      key: crypto.randomUUID(),
      dueDate: t.dueDate ?? "",
    })),
  );
  const [decisions, setDecisions] = useState<DraftDecision[]>(() =>
    (extraction?.decisions ?? []).map((d) => ({ ...d, key: crypto.randomUUID() })),
  );
  const [requirements, setRequirements] = useState<DraftRequirement[]>(() =>
    (extraction?.requirements ?? []).map((r) => ({ ...r, key: crypto.randomUUID() })),
  );
  const [error, setError] = useState<string | null>(null);

  const existing = clients.find((c) => c.id === choice);
  const projects = useQuery({ ...projectsOptions(existing?.id ?? ""), enabled: !!existing });
  const defaultProject = projects.data?.find((p) => p.is_default) ?? projects.data?.[0];
  const clientName = existing?.name ?? (choice === NEW ? newName.trim() : "");

  function chooseClient(next: string) {
    setChoice(next);
    setProjectId("");
    setConfirmed(false);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!clientName) {
      return setError(choice === NEW ? "Enter the new client's name." : "Choose a client.");
    }
    if (!confirmed) return setError("Confirm which client this meeting was with.");
    if (tasks.some((t) => !t.title.trim())) return setError("Give every task a title, or remove it.");
    if ([...decisions, ...requirements].some((i) => !i.text.trim())) {
      return setError("Fill in every decision and requirement, or remove it.");
    }
    onSave({
      client: existing
        ? { kind: "existing", id: existing.id, projectId: projectId || null }
        : { kind: "new", name: newName.trim() },
      summary,
      tasks: tasks.map((t) => ({
        title: t.title,
        dueDate: t.dueDate || null,
        priority: t.priority,
        sourceQuote: t.sourceQuote,
      })),
      decisions: decisions.map((d) => ({ text: d.text, sourceQuote: d.sourceQuote })),
      requirements: requirements.map((r) => ({
        text: r.text,
        type: r.type,
        sourceQuote: r.sourceQuote,
      })),
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <p className="text-sm text-muted-foreground">
        {extraction
          ? "Check everything below. Nothing is saved until you press Save meeting."
          : "Enter the items yourself. Nothing is saved until you press Save meeting."}
      </p>

      <fieldset disabled={saving} className="space-y-6">
        <section aria-labelledby="client-heading" className="rounded-xl border bg-card p-4">
          <h2 id="client-heading" className="text-sm font-semibold text-foreground">
            Client
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Client" id="review-client">
              <Select value={choice} onValueChange={chooseClient} disabled={saving}>
                <SelectTrigger id="review-client">
                  <SelectValue placeholder="Choose a client" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NEW}>New client…</SelectItem>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {choice === NEW ? (
              <Field label="New client name" id="review-new-client">
                <Input
                  id="review-new-client"
                  maxLength={200}
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    setConfirmed(false);
                  }}
                />
              </Field>
            ) : null}
            {existing && projects.data && showProjectPicker(projects.data) ? (
              <Field label="Project" id="review-project">
                <Select
                  value={projectId || (defaultProject?.id ?? "")}
                  onValueChange={setProjectId}
                  disabled={saving}
                >
                  <SelectTrigger id="review-project">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.data.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ) : null}
          </div>
          {existing && projects.isError ? (
            <p role="alert" className="mt-3 text-sm text-destructive">
              We couldn't load this client's projects. The meeting will be filed under General.{" "}
              <button type="button" className="underline" onClick={() => void projects.refetch()}>
                Try again
              </button>
            </p>
          ) : null}
          {clientName ? (
            <div className="mt-4 flex items-start gap-2">
              <Checkbox
                id="review-confirm"
                className="mt-0.5"
                checked={confirmed}
                onCheckedChange={(v) => setConfirmed(v === true)}
              />
              <Label htmlFor="review-confirm" className="min-w-0 break-words leading-5">
                Yes, this meeting was with {clientName}
              </Label>
            </div>
          ) : null}
        </section>

        <Field label="Summary" id="review-summary">
          <Textarea
            id="review-summary"
            rows={4}
            maxLength={SUMMARY_MAX}
            className="bg-card"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
        </Field>

        <ItemSection
          title="Tasks"
          noun="task"
          items={tasks}
          setItems={setTasks}
          blank={(): DraftTask => ({ ...manualItem(), title: "", dueDate: "", priority: "medium" })}
          render={(task, n, change) => (
            <>
              <Input
                aria-label={`Task ${n} title`}
                maxLength={TITLE_MAX}
                value={task.title}
                onChange={(e) => change({ title: e.target.value })}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Due date" id={`due-${task.key}`}>
                  <Input
                    id={`due-${task.key}`}
                    type="date"
                    value={task.dueDate}
                    onChange={(e) => change({ dueDate: e.target.value })}
                  />
                </Field>
                <Field label="Priority" id={`priority-${task.key}`}>
                  <Select
                    value={task.priority}
                    disabled={saving}
                    onValueChange={(v) =>
                      change({ priority: v === "low" || v === "high" ? v : "medium" })
                    }
                  >
                    <SelectTrigger id={`priority-${task.key}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            </>
          )}
        />

        <ItemSection
          title="Decisions"
          noun="decision"
          items={decisions}
          setItems={setDecisions}
          blank={() => ({ ...manualItem(), text: "" })}
          render={(decision, n, change) => (
            <Textarea
              aria-label={`Decision ${n}`}
              rows={2}
              maxLength={TEXT_MAX}
              value={decision.text}
              onChange={(e) => change({ text: e.target.value })}
            />
          )}
        />

        <ItemSection
          title="Requirements"
          noun="requirement"
          items={requirements}
          setItems={setRequirements}
          blank={(): DraftRequirement => ({ ...manualItem(), text: "", type: "new" })}
          render={(requirement, n, change) => (
            <>
              <Textarea
                aria-label={`Requirement ${n}`}
                rows={2}
                maxLength={TEXT_MAX}
                value={requirement.text}
                onChange={(e) => change({ text: e.target.value })}
              />
              <Field label="Type" id={`type-${requirement.key}`}>
                <Select
                  value={requirement.type}
                  disabled={saving}
                  onValueChange={(v) => change({ type: v === "change" ? "change" : "new" })}
                >
                  <SelectTrigger id={`type-${requirement.key}`} className="sm:w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new">New</SelectItem>
                    <SelectItem value="change">Change</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </>
          )}
        />
      </fieldset>

      <FormError message={error ?? saveError} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onBack} disabled={saving}>
          Back to notes
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save meeting"}
        </Button>
      </div>
    </form>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

function ItemSection<T extends Quoted>({
  title,
  noun,
  items,
  setItems,
  blank,
  render,
}: {
  title: string;
  noun: string;
  items: T[];
  setItems: (update: (current: T[]) => T[]) => void;
  blank: () => T;
  render: (item: T, position: number, change: (patch: Partial<T>) => void) => ReactNode;
}) {
  return (
    <section aria-label={title}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h2 className="text-sm font-semibold text-foreground">
          {title} ({items.length})
        </h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={items.length >= ITEMS_MAX}
          onClick={() => setItems((current) => [...current, blank()])}
        >
          <Plus aria-hidden="true" />
          Add {noun}
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
          No {title.toLowerCase()}.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((item, index) => (
            <li key={item.key} className="space-y-3 rounded-xl border bg-card p-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <div className="min-w-0 space-y-3">
                  {render(item, index + 1, (patch) =>
                    setItems((current) =>
                      current.map((i) => (i.key === item.key ? { ...i, ...patch } : i)),
                    ),
                  )}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${noun} ${index + 1}`}
                  onClick={() => setItems((current) => current.filter((i) => i.key !== item.key))}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
              {item.quoteVerified ? null : (
                <p className="flex flex-wrap items-center gap-2 text-sm text-due-soon">
                  <Badge variant="outline" className="border-due-soon text-due-soon">
                    <TriangleAlert className="mr-1 size-3" aria-hidden="true" />
                    Check this
                  </Badge>
                  The quote wasn't found in your notes, so it won't be saved.
                </p>
              )}
              {item.sourceQuote ? (
                <blockquote className="whitespace-pre-line break-words border-l-2 pl-3 text-sm text-muted-foreground">
                  {item.sourceQuote}
                </blockquote>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
