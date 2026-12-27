import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function PageError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  const queryBoundary = useQueryErrorResetBoundary();
  return (
    <section className="mx-auto max-w-3xl">
      <div role="alert" className="rounded-xl border border-destructive/30 bg-card p-8 text-center">
        <p className="text-sm font-medium text-foreground">This page didn't load</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Your data is safe. Check your connection and try again.
        </p>
        <Button
          className="mt-4"
          onClick={() => {
            queryBoundary.reset();
            void router.invalidate();
            reset();
          }}
        >
          Try again
        </Button>
      </div>
    </section>
  );
}

export function PageLoading({ label }: { label: string }) {
  return (
    <section className="mx-auto max-w-3xl" role="status" aria-label={label}>
      <Skeleton className="h-8 w-40" />
      <div className="mt-6 space-y-3">
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
      </div>
    </section>
  );
}

export function ClientNotFound() {
  return (
    <section className="mx-auto max-w-3xl">
      <div className="rounded-xl border border-dashed bg-card p-8 text-center">
        <p className="text-sm font-medium text-foreground">Client not found</p>
        <p className="mt-1 text-sm text-muted-foreground">
          This client doesn't exist or was deleted.
        </p>
        <Button asChild className="mt-4">
          <Link to="/clients">Back to clients</Link>
        </Button>
      </div>
    </section>
  );
}

export function EmptyState({
  title,
  note,
  action,
}: {
  title: string;
  note: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed bg-card p-8 text-center">
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{note}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
