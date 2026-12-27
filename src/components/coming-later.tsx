export function ComingLater({ title, note }: { title: string; note: string }) {
  return (
    <section className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
      <div className="mt-6 rounded-xl border border-dashed bg-card p-8 text-center">
        <p className="text-sm font-medium text-foreground">Nothing here yet</p>
        <p className="mt-1 text-sm text-muted-foreground">{note}</p>
      </div>
    </section>
  );
}
