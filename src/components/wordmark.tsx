import { Link } from "@tanstack/react-router";

export function Wordmark() {
  return (
    <Link
      to="/"
      className="rounded-sm text-lg font-semibold tracking-tight text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
    >
      ClientLoop <span className="text-primary">AI</span>
    </Link>
  );
}
