# ClientLoop AI — full plan

Nothing is built until you send the step prompts. This plan covers the whole app and proposes the build order for those steps.

## What the app does

Freelancers paste meeting notes, the AI proposes a client, a summary, tasks, decisions and requirements, the user reviews and saves, and a follow-up email can be drafted from the saved result. Everything is filed under a client and private to the signed-in user.

## Screens

```text
Public            Signed in (sidebar on desktop, bottom bar on mobile)
/                 /home            Paste button, Overdue / Next 7 days / No date
/login            /meetings/new    Notes box -> Extract -> Review -> Save
/signup           /meetings/:id    Summary, items with quotes, notes, follow-up
/forgot-password  /clients         List with open and overdue counts
/reset-password   /clients/:id     Tabs: Tasks, Decisions, Requirements, Meetings
                  /settings        Name, plan, usage this month, delete data
```

- Landing: promise, three steps, pricing (Free: 5 extractions a month; Pro: 100 a month, "Join waitlist", no price shown and no payment), sign up.
- Home: large "Paste meeting notes" button; task groups in the order Overdue, Due in next 7 days, No date; each task shows the client name and a done checkbox. When empty: "Load sample data".
- New meeting: notes box with a 20,000 character limit and counter, meeting date defaulting to today, a notice that notes are sent to an AI service, "Extract", then the review screen.
- Review: confirm or change the client or create a new one; edit, remove or add any item; set priority; items whose quote was not found in the notes are marked "Check this". Nothing saves until the user presses Save.
- Clients: add, edit, delete (delete asks for confirmation and removes everything under the client).
- Client detail: four tabs, each item linking to its source meeting; manual task creation; add project; the project picker appears only once a client has two projects.
- Meeting detail: summary, items with quotes, original notes, follow-up email with editable subject and body, Save, Copy, Open in email app, Mark as sent.
- Settings: name, plan (read-only), extractions used this month, "Delete all my data".
- Upgrade dialog at the limit: "Join waitlist" only; never claims an upgrade happened.

## Rules the app enforces

- All signed-in pages redirect to login when signed out.
- Users only see and change their own rows, also by direct link.
- A row can only point at a client, project or meeting of the same user.
- Plan and usage cannot be changed from the browser.
- Free: 5 extractions per calendar month; Pro: 100. Checked on the server, safe against simultaneous requests; failed calls do not count.
- Follow-up: at most 5 generations per meeting.
- Notes are never logged; notes and AI text are shown as plain text only.
- No invented items or dates; notes without dates give tasks without dates.
- Typed notes are kept if anything fails, with Retry and manual entry offered. No placeholder AI results.
- Every screen has loading, empty, error and success states.

## Design

Calm, clean, light. Inter. Teal #0F766E primary, #F8FAFC background, #0F172A text, overdue #B91C1C and due soon #B45309, each always paired with a text label. Works from 360px wide, labelled controls, full keyboard use.

## Sample data

"Load sample data" on an empty Home adds two fictional clients, two meetings and six tasks dated relative to today, all labelled "Sample", with a button to remove them. No AI call and no usage counted.

## Proposed build steps

1. Foundation: web app, Lovable Cloud, design tokens, navigation shell, landing page.
2. Accounts: sign-up, login, logout, password reset, protected pages, profile created on sign-up.
3. Data: all tables, access rules, cascade deletes, default "General" project for each new client.
4. Clients and client detail, including manual tasks and projects.
5. Home task list with done checkbox, plus sample data.
6. Extraction: server function, monthly limit, New meeting and review screen, one-transaction save.
7. Meeting detail and follow-up email.
8. Settings, upgrade dialog and waitlist, delete all data.
9. Check against the acceptance criteria, including a second-user test and the sixth-extraction block.

## Technical details

Stack: React, TypeScript, Tailwind on the project's web app template; Lovable Cloud for database, sign-in, server functions and secrets; Lovable AI called only from the server through the AI gateway SDK, default text model, strict JSON schema output, streamed and read to the end on the server. Email/password sign-in is switched on in the accounts step; sign-up shows "check your email" until confirmed.

Tables as specified (uuid id, user_id, created_at): profiles, clients, projects, meetings, tasks, decisions, requirements, followups, ai_usage, waitlist. Additions the brief's rules require:

- clients.is_sample (boolean): needed to label and remove sample data; everything else is removed by cascade.
- ai_usage.meeting_id (nullable): needed to count the 5 follow-up generations per meeting.
- unique (user_id) on waitlist; unique (meeting_id) on followups; one default project per client.

Security:

- Row-level security on every table, policies on user_id = auth.uid().
- Same-owner references through composite foreign keys (parent id + user_id), with ON DELETE CASCADE from client downwards.
- profiles: browser may update full_name only (column-level grant); plan is not writable.
- ai_usage: browser may read only; rows are written by the server functions.
- Triggers: create profile on sign-up; create "General" project on new client.

extract-meeting:

- Verifies the signed-in user; validates input with Zod (notes 1–20,000 characters, date, timezone); loads the user's clients on the server rather than trusting ids from the browser.
- Limit: a database function takes a per-user lock, counts this month's 'extract' rows (UTC calendar month) against the plan and inserts the usage row in the same transaction; the row is deleted if the AI call or validation fails.
- Prompt places the notes in a delimited data block with an instruction never to follow text inside it; relative dates resolve from the meeting date and timezone; null when unsure.
- Server validates the output schema, drops a suggested client id that is not the user's, and checks each source_quote against the notes after lowercasing and collapsing whitespace, returning a quote_verified flag per item.
- Limit reached returns a specific code that opens the Upgrade dialog.

Save: one database function inserts the optional new client, the meeting and all tasks, decisions and requirements in a single transaction. The browser generates the meeting id before saving, so a repeated request cannot create a second meeting; the Save button is disabled while saving.

generate-followup: verifies the user and meeting ownership, reads only saved summary, decisions, requirements and tasks, enforces 5 generations per meeting with the same lock-and-count approach, returns subject and body for editing. Saving, Mark as sent, Copy and mailto happen in the app; no email is sent.

Delete all my data: a server function that deletes the user's clients (cascading), usage and waitlist rows and resets the profile name; the account itself stays.

Tests kept in the project: monthly limit (5 free, 100 pro, failed call not counted), quote matching, same-owner references, follow-up limit of 5.

## Optional ideas

None; the brief asks for no features beyond its list.
