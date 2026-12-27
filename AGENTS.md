<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The product plan is in `.lovable/plan/`. Sign-in is Lovable Cloud email and password on the app's own pages (`/login`, `/signup`, `/forgot-password`, `/reset-password`). Why: paths fixed by the plan; the source's hosted sign-in is not available here.
- `AuthProvider` in `src/hooks/use-auth.tsx` holds the only `onAuthStateChange` listener; pages read `useAuth()`. Why: a second listener thrashes the router and cache.
- Signed-in pages live under `src/routes/_authenticated/`; the signed-in home is `/home`. Why: paths fixed by the plan.
- Server logic (AI calls, limits, delete-all) is `createServerFn` with `requireSupabaseAuth`, not edge functions. Why: this stack has no edge functions.
- Every table carries `user_id` (the auth user id, no key to `auth.users`); child rows reference parents through composite foreign keys that include `user_id`, and RLS compares it to the signed-in user. Why: a row may only point at the same user's data.
- `profiles.plan` and `ai_usage` are never writable from the browser; change them only in server code. Why: plan limits must not be bypassable.
- Meeting notes are never logged on the server. Why: they are private client material.
