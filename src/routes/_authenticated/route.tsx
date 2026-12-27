import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { FilePlus2, Home, LogOut, Settings, Users } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";
import { userLabel as labelOf } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

// Every page under _authenticated/ requires a signed-in user. The session lives in the browser,
// which the server cannot read, so these pages render client-side only.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
    return { user: data.user };
  },
  pendingComponent: () => (
    <div
      role="status"
      className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground"
    >
      Loading…
    </div>
  ),
  component: AppShell,
});

const navItems = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/clients", label: "Clients", icon: Users },
  { to: "/meetings/new", label: "New meeting", icon: FilePlus2 },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

function AppShell() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const userLabel = labelOf(user);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) toast.error(`Log out failed: ${error.message}`);
    void navigate({ to: "/", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:shadow-sm"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r bg-sidebar md:flex">
        <div className="px-5 py-5">
          <Wordmark />
        </div>
        <nav aria-label="Main" className="flex-1 px-3">
          <ul className="space-y-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  activeProps={{
                    className: "bg-sidebar-accent text-sidebar-accent-foreground",
                    "aria-current": "page",
                  }}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="border-t p-3">
          <div className="flex min-w-0 items-center gap-2 px-3 pb-2">
            <p className="truncate text-xs text-muted-foreground" title={userLabel}>
              {userLabel}
            </p>
          </div>
          <Button variant="ghost" className="w-full justify-start" onClick={() => void signOut()}>
            <LogOut aria-hidden="true" />
            Log out
          </Button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="flex items-center justify-between border-b bg-card px-4 py-3 md:hidden">
        <Wordmark />
        <Button variant="ghost" size="sm" onClick={() => void signOut()}>
          <LogOut aria-hidden="true" />
          Log out
        </Button>
      </header>

      <main id="main" className="px-4 pb-24 pt-6 md:ml-60 md:px-8 md:pb-10 md:pt-8">
        <Outlet />
      </main>

      {/* Mobile bottom bar */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t bg-card md:hidden">
        <ul className="grid grid-cols-4">
          {navItems.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <Link
                to={to}
                className="flex flex-col items-center gap-1 px-1 py-2 text-[11px] font-medium text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                activeProps={{ className: "text-primary", "aria-current": "page" }}
              >
                <Icon className="size-5" aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
