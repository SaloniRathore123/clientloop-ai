import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import {
  ClientFormDialog,
  DeleteClientDialog,
  type ClientSummary,
} from "@/components/client-dialogs";
import { EmptyState, PageError, PageLoading } from "@/components/page-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { clientsListOptions } from "@/lib/clients";
import { todayISO } from "@/lib/task-rules";

export const Route = createFileRoute("/_authenticated/clients/")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(clientsListOptions(todayISO()));
  },
  head: () => ({
    meta: [{ title: "Clients — ClientLoop AI" }, { name: "robots", content: "noindex" }],
  }),
  pendingComponent: () => <PageLoading label="Loading clients" />,
  errorComponent: PageError,
  notFoundComponent: () => <EmptyState title="Page not found" note="This page doesn't exist." />,
  component: ClientsPage,
});

function ClientsPage() {
  const { data: clients } = useSuspenseQuery(clientsListOptions(todayISO()));
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<ClientSummary | null>(null);
  const [deleting, setDeleting] = useState<ClientSummary | null>(null);

  return (
    <section className="mx-auto max-w-3xl">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="truncate text-2xl font-semibold tracking-tight text-foreground">Clients</h1>
        <Button onClick={() => setAdding(true)}>
          <Plus aria-hidden="true" />
          Add client
        </Button>
      </div>

      {clients.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No clients yet"
            note="Add your first client to start keeping tasks and meetings under it."
            action={<Button onClick={() => setAdding(true)}>Add client</Button>}
          />
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {clients.map((client) => (
            <li
              key={client.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-xl border bg-card p-4"
            >
              <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-2">
                  <Link
                    to="/clients/$clientId"
                    params={{ clientId: client.id }}
                    className="truncate rounded-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {client.name}
                  </Link>
                  {client.is_sample ? (
                    <Badge variant="secondary" className="shrink-0">
                      Sample
                    </Badge>
                  ) : null}
                </div>
                {client.contact_name || client.email ? (
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">
                    {[client.contact_name, client.email].filter(Boolean).join(" · ")}
                  </p>
                ) : null}
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  <span className="text-muted-foreground">
                    {client.open} open {client.open === 1 ? "task" : "tasks"}
                  </span>
                  {client.overdue > 0 ? (
                    <span className="font-medium text-overdue">{client.overdue} overdue</span>
                  ) : null}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${client.name}`}
                  onClick={() => setEditing(client)}
                >
                  <Pencil aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${client.name}`}
                  onClick={() => setDeleting(client)}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ClientFormDialog open={adding} onOpenChange={setAdding} />
      <ClientFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        {...(editing ? { client: editing } : {})}
      />
      <DeleteClientDialog client={deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </section>
  );
}
