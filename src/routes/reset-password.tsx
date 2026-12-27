import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AuthCard, FormError } from "@/components/auth-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

const PASSWORD_MIN = 8;

// The link in the reset email opens this page and signs the person in for the password change.
export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [{ title: "Set a new password — ClientLoop AI" }, { name: "robots", content: "noindex" }],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const { user, ready } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < PASSWORD_MIN) {
      setError(`Choose a password of at least ${PASSWORD_MIN} characters.`);
      return;
    }
    setBusy(true);
    const result = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (result.error) {
      setError(`The password wasn't changed: ${result.error.message}`);
      return;
    }
    toast.success("Your new password is saved.");
    void navigate({ to: "/home", replace: true });
  }

  if (!ready) {
    return (
      <AuthCard title="Set a new password">
        <p role="status" className="text-sm text-muted-foreground">
          Checking your link…
        </p>
      </AuthCard>
    );
  }

  if (!user) {
    return (
      <AuthCard
        title="This link has expired"
        description="Reset links work once and for a limited time."
        footer={
          <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Back to log in
          </Link>
        }
      >
        <Button asChild className="w-full">
          <Link to="/forgot-password">Send a new link</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Set a new password" description={user.email ?? ""}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormError message={error} />
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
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
        <Button type="submit" className="w-full" disabled={busy || !password}>
          {busy ? "Saving…" : "Save password"}
        </Button>
      </form>
    </AuthCard>
  );
}
