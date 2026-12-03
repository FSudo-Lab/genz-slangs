# AGENTS.md — Gen Archives

Shared context for any AI tool working in this repo. Keep UI and logic consistent across modules.

## What this is
A dictionary of Gen Z slang. Guests can browse. Logged-in users can submit. Admins review submissions. Only approved entries appear in the public archive.

## Roles and rules
- **Guest:** read-only (home `/`, archive, word page, leaderboard). No account needed to browse. Cannot submit.
- **User:** everything a guest can do, plus submit, view "My submissions", edit and resubmit rejected entries.
- **Admin:** approve or reject pending entries. A rejection REQUIRES a reason. Admins are set manually (no admin signup).
- Submission lifecycle: `pending → approved | rejected`. Rejected → user edits → `pending` again.
- Only `approved` slang is public, searchable, viewable, and counted in leaderboards.
- Duplicate check: a word cannot be submitted if the same slug is already `approved` or `pending`.

## Notifications (registered users)
- Users get an in-app notification (bell in the navbar, unread badge) when their submission is received, approved, or rejected. A rejection notification includes the admin's reason.
- Created in `src/lib/store.tsx` (`makeNotification`). Only the author is notified; admins and guests see no bell.
- Clicking a notification marks it read and opens the word (approved) or My submissions (others). Logging in shows a toast if there are unread ones.

## Landing and auth flow
- `/` is the landing page. Login and signup are NOT the entry point; they appear only when a guest tries to submit or taps "Log in".
- `Guard` shows a "Log in to submit" gate for guests. It links to `/login?next=<path>` and `/signup?next=<path>`.
- After auth, `AuthExperience` redirects to `next` (must start with `/`, never `//`, `/login` or `/signup`; default `/archive`). Guests who log in from `/submit` land back on `/submit`.

## Leaderboards (Top 10, admins excluded)
- **Most viewed:** sum of `views` across the user's APPROVED slang.
- **Most submitted:** count of the user's APPROVED slang.
- Views: +1 per word per browser session (guests included).

## Stack
- Frontend: Next.js (App Router) + TypeScript, plain CSS in `src/app/globals.css`. No UI library.
- Backend (later): Python (FastAPI) + Supabase/PostgreSQL, same as FSudoPay.
- Current MVP: NO backend. Seed data lives in `src/lib/seed.ts`; state lives in `src/lib/store.tsx` (React context + localStorage).
- Pages only talk to `useStore()`. When the backend arrives, replace the store internals with API calls and keep the hook's shape.

## Demo accounts (password `demo1234`)
- `admin@genarchives.test` (admin), `kyla@genarchives.test` (user)

## UI/UX rules
- Ultramarine and paper theme, tokens in `:root` of `globals.css`: ultramarine `#2a2bf0`, paper `#f6f3ff`, ink `#15122e`, pink `#ff7ac6`, stamp `#e0267f`, highlighter `#ffe94a`. Change colors there only.
- Fonts (self-hosted via @fontsource): Gloock for display, Instrument Sans for UI. Look: 2px ink borders and hard offset shadows.
- Logo: the supplied neon image at `public/gen-archives-logo.png`, always shown on an ink badge (its colors need a dark background). Use `src/components/Logo.tsx` (`Logo`; `variant="dark"` on blue). Favicon: `src/app/icon.svg` and `apple-icon.png` (the "G" from the logo).
- System name is "Gen Archives" (not "GenZ Archives"). Use it in titles, labels, and copy.
- Animations must be smooth and cheap: animate `transform` and `opacity` only; no layout-thrashing, no scroll listeners for effects (use IntersectionObserver), no heavy animation libraries.
- Always respect `prefers-reduced-motion` (already handled globally).
- Mobile-first: test at 375px. Keep tap targets at least 40px.
- Copy tone: Taglish, friendly, short.

## Security notes for the real backend
- Passwords in seed are plaintext for demo only. Use Supabase Auth in production.
- Enforce roles on the API, not just in the UI (`Guard` is client-side only).
- Validate and length-limit all submitted text server-side; render as text (React escapes by default).
