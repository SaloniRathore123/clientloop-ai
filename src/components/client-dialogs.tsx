import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { FormError } from "@/components/auth-card";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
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
import { clientKeys, createClient, deleteClient, updateClient } from "@/lib/clients";

export type ClientSummary = {
  id: string;
  name: string;
  contact_name: string | null;
  email: string | null;
};

export function ClientFormDialog({
  open,
  onOpenChange,
  client,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client?: ClientSummary;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{client ? "Edit client" : "Add client"}</DialogTitle>
          <DialogDescription>
            {client
              ? "Change this client's details."
              : "A General project is created for every new client."}
          </DialogDescription>
        </DialogHeader>
        <ClientForm {...(client ? { client } : {})} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ClientForm({ client, onDone }: { client?: ClientSummary; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(client?.name ?? "");
  const [contact, setContact] = useState(client?.contact_name ?? "");
  const [email, setEmail] = useState(client?.email ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      const input = {
        name: name.trim(),
        contact_name: contact.trim() || null,
        email: email.trim() || null,
      };
      if (client) await updateClient(client.id, input);
      else await createClient(input);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: clientKeys.all });
      toast.success(client ? "Client updated" : "Client added");
      onDone();
    },
    onError: () => setError("We couldn't save this client. Please try again."),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Enter a client name.");
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return setError("Enter a valid email address, or leave it empty.");
    }
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="client-name">Client name</Label>
        <Input
          id="client-name"
          required
          maxLength={200}
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="client-contact">Contact person (optional)</Label>
        <Input
          id="client-contact"
          maxLength={200}
          value={contact}
          onChange={(e) => setContact(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="client-email">Email (optional)</Label>
        <Input
          id="client-email"
          type="email"
          maxLength={320}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <FormError message={error} />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : client ? "Save changes" : "Add client"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function DeleteClientDialog({
  client,
  onOpenChange,
  beforeRefresh,
}: {
  /** The client to delete; null keeps the dialog closed. */
  client: ClientSummary | null;
  onOpenChange: (open: boolean) => void;
  /** Runs after the delete and before the lists refresh, e.g. to leave the deleted client's page. */
  beforeRefresh?: (id: string) => Promise<void>;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const remove = useMutation({
    mutationFn: async (id: string) => {
      await deleteClient(id);
      return id;
    },
    onSuccess: async (id) => {
      if (beforeRefresh) await beforeRefresh(id);
      queryClient.removeQueries({ queryKey: clientKeys.detail(id) });
      await queryClient.invalidateQueries({ queryKey: ["clients", "list"] });
      toast.success("Client deleted");
      onOpenChange(false);
    },
    onError: () => setError("We couldn't delete this client. Please try again."),
  });

  return (
    <AlertDialog
      open={client !== null}
      onOpenChange={(next) => {
        if (remove.isPending) return;
        setError(null);
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {client?.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes the client and everything under it: projects, meetings, tasks,
            decisions, requirements and follow-up emails. This can't be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <FormError message={error} />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => {
              setError(null);
              if (client) remove.mutate(client.id);
            }}
          >
            {remove.isPending ? "Deleting…" : "Delete client"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
