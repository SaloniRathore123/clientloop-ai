import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { AuthCard, FormError } from "@/components/auth-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

const PASSWORD_MIN = 8;

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Sign up — ClientLoop AI" },
      { name: "description", content: "Create a free ClientLoop AI account." },
      { property: "og:title", content: "Sign up — ClientLoop AI" },
      { property: "og:description", content: "Create a free ClientLoop AI account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SignupPage,
});

function SignupPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    if (user) void navigate({ to: "/home", replace: true });
  }, [user, navigate]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < PASSWORD_MIN) {
      setError(`Choose a password of at least ${PASSWORD_MIN} characters.`);
      return;
    }
    setBusy(true);
    const address = email.trim();
    const result = await supabase.auth.signUp({
      email: address,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: { full_name: name.trim().slice(0, 200) },
      },
    });
    setBusy(false);
    if (result.error) {
      setError(`Sign up failed: ${result.error.message}`);
      return;
    }
    if (result.data.session) void navigate({ to: "/home", replace: true });
    else setSentTo(address);
  }

  const footer = (
    <>
      Already have an account?{" "}
      <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
        Log in
      </Link>
    </>
  );

  if (sentTo) {
    return (
      <AuthCard title="Check your email" footer={footer}>
        <p role="status" className="text-sm text-muted-foreground">
          We sent a confirmation link to <span className="font-medium text-foreground">{sentTo}</span>.
          Open it to finish creating your account, then log in.
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Create your account" description="Free: 5 extractions a month." footer={footer}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormError message={error} />
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            autoComplete="name"
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            aria-describedby="password-hint"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <p id="password-hint" className="text-xs text-muted-foreground">
            At least {PASSWORD_MIN} characters.
          </p>
        </div>
        <Button type="submit" className="w-full" disabled={busy || !email.trim() || !password}>
          {busy ? "Creating account…" : "Sign up"}
        </Button>
      </form>
    </AuthCard>
  );
}
