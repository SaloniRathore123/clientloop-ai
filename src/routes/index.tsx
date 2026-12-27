import { createFileRoute, Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";
import { useAuth } from "@/hooks/use-auth";

const TITLE = "ClientLoop AI — meeting notes to tasks and follow-ups";
const DESCRIPTION =
  "For freelancers and solo consultants: paste client meeting notes and get tasks, decisions, requirements and a follow-up email in under a minute.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const steps = [
  {
    title: "Paste your notes",
    text: "Drop in the notes from your Zoom or Meet call, as rough as they are.",
  },
  {
    title: "Review what was found",
    text: "Tasks, decisions and requirements, each with the line it came from. Edit anything before saving.",
  },
  {
    title: "Send the follow-up",
    text: "A short follow-up email drafted from what you saved, ready to copy or open in your email app.",
  },
];

function Index() {
  const signedIn = Boolean(useAuth().user);

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4">
        <Wordmark />
        <nav aria-label="Account" className="flex items-center gap-2">
          {signedIn ? (
            <Button asChild size="sm">
              <Link to="/home">Open app</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link to="/login">Log in</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/signup">Sign up</Link>
              </Button>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-20">
        <section className="py-14 sm:py-20">
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Meeting notes in. Tasks, decisions and a follow-up out.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
            ClientLoop AI turns pasted client meeting notes into an organized list you review and
            save, filed under the right client, in under a minute.
          </p>
          <div className="mt-8">
            {signedIn ? (
              <Button asChild size="lg">
                <Link to="/home">Open app</Link>
              </Button>
            ) : (
              <Button asChild size="lg">
                <Link to="/signup">Sign up free</Link>
              </Button>
            )}
          </div>
        </section>

        <section aria-labelledby="how" className="border-t py-12">
          <h2 id="how" className="text-2xl font-semibold tracking-tight text-foreground">
            How it works
          </h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {steps.map((step, i) => (
              <li key={step.title} className="rounded-xl border bg-card p-5">
                <span className="text-sm font-semibold text-primary">Step {i + 1}</span>
                <h3 className="mt-2 font-semibold text-foreground">{step.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="pricing" className="border-t py-12">
          <h2 id="pricing" className="text-2xl font-semibold tracking-tight text-foreground">
            Pricing
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border bg-card p-6">
              <h3 className="font-semibold text-foreground">Free</h3>
              <p className="mt-1 text-sm text-muted-foreground">5 extractions a month.</p>
              {signedIn ? (
                <Button asChild className="mt-5">
                  <Link to="/home">Open app</Link>
                </Button>
              ) : (
                <Button asChild className="mt-5">
                  <Link to="/signup">Sign up free</Link>
                </Button>
              )}
            </div>
            <div className="rounded-xl border bg-card p-6">
              <h3 className="font-semibold text-foreground">Pro</h3>
              <p className="mt-1 text-sm text-muted-foreground">100 extractions a month.</p>
              <p className="mt-5 text-sm text-muted-foreground">
                Not available yet. You can join the waitlist from inside the app.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
