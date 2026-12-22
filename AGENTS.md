# AGENTS.md — Gen Archives

Shared context for any AI tool working in this repo. Keep UI and logic consistent across modules.

## What this is
A dictionary of Gen Z slang. Guests can browse. Logged-in users can submit. Admins review submissions. Only approved entries appear in the public archive.

## Roles and rules
- **Guest:** read-only (home `/`, archive, word page, leaderboard). No account needed to browse. Cannot submit.
- **User:** everything a guest can do, plus submit, view "My submissions", edit and resubmit rejected entries, and play the slang quiz (`/quiz`) and Spelling Bee with friends (`/quiz/bee`).
- **Admin:** approve or reject pending entries. A rejection REQUIRES a reason. Admins are set manually (no admin signup).
- Submission lifecycle: `pending → approved | rejected`. Rejected → user edits → `pending` again.
- Only `approved` slang is public, searchable, viewable, and counted in leaderboards.
- Duplicate check: a word cannot be submitted if the same slug is already `approved` or `pending`.
- Part of speech and pronunciation (GA-39): both optional on Add Slang (dropdown: Noun, Verb, Adjective, Adverb, Interjection, Phrase; pronunciation up to 60 characters, as the author writes it). Admins see them in the Review Queue and edit them there ("Edit" opens the full form for a waiting word; it stays waiting) and in the Word Library. A word can't be approved without both: the API answers 400 ("Add the part of speech and pronunciation before approving.") and the Review Queue's Approve shows a modal listing what's missing, with "Edit details". Shown under the word on its page as "noun · RIZ", only when given.

## Notifications (registered users)
- Users get an in-app notification (bell in the navbar, unread badge) when their submission is received, approved, or rejected. A rejection notification includes the admin's reason.
- Created in `src/lib/store.tsx` (`makeNotification`). Only the author is notified; admins and guests see no bell.
- Clicking a notification marks it read and opens the word (approved) or My words (others). Logging in shows a toast if there are unread ones.

## Landing and auth flow
- `/` is the landing page. Login and signup are NOT the entry point; they appear only when a guest tries to submit or taps "Log in".
- `Guard` shows a "Log in to submit" gate for guests. It links to `/login?next=<path>` and `/signup?next=<path>`.
- After auth, `AuthExperience` redirects to `next` (must start with `/`, never `//`, `/login` or `/signup`; default `/archive`). Guests who log in from `/submit` land back on `/submit`.
- Logging out (after "Yes, log out") shows a short "Logging out…" screen, then always lands on Home (`/`), from any page, desktop or mobile. Home then shows "You have been logged out successfully." under the header; it stays until the user closes it, leaves Home or logs in again (no toast).
- The footer shows only "© <year> Gen Archives" (no demo text or reset button).

## Leaderboards (Top 10, admins excluded)
- **Most viewed:** sum of `views` across the user's APPROVED slang.
- **Most published:** count of the user's APPROVED slang.
- Views (GA-33, counted by the API in the `slang_views` table): a logged-in user counts once per word, ever. A guest counts once per word per browser every 24 hours. A word's `views` always equals its rows in `slang_views`.
- **Quiz (GA-38):** total correct answers across all of a player's quiz rounds; on a tie, fewer answers ranks higher. Shown as the third tab on Top 10 (`/leaderboard?tab=quiz`).
- **Spelling Bee (GA-38):** total points across finished games with 2+ players; ties go to more wins, then fewer games. The winner is the top score among players who stayed to the end (ties all win; a 0–0 game with nobody leaving has no winner). Players who leave can't win; if everyone else leaves, the game ends at once and the last player wins. Fourth tab on Top 10 (`/leaderboard?tab=bee`).

## Slang quiz (GA-38)
- `/quiz`, logged-in only (guests see the `Guard` gate "Log in to play"; the API answers 401). Admins can play but are left off the quiz leaderboard.
- A round is 10 questions from APPROVED words only, no word twice in a round, mixing: guess the meaning, guess the word, fill in the blank (only words that appear in their own example).
- The API builds the round and keeps the answers (`quiz_rounds` table, no browser access). An answer is shown only after the user answers; questions go in order and each is answered once. The browser never sends a score.

## Spelling Bee (GA-38, part of the quiz)
- Online, 2–4 logged-in players (guests get the gate; the API answers 401). The host opens a room at `/quiz/bee` and shares its 6-character code or `/quiz/bee/<CODE>`; each player picks one of six original characters (no two the same in a room).
- The host picks 3 or 5 rounds and the word length (mixed, easy ≤5, normal 6–9, hard ≥10 letters) and starts. Turns go player 1, 2, 3… each round; every turn has a different APPROVED word.
- On a turn everyone sees the meaning, the example with a blank and the word's letter boxes; only that player can type. 40 s per turn, timed by the server.
- Read-aloud (browser text-to-speech, no service): when your turn starts the browser says "Spell: <word>"; "Hear the word" repeats it and "Use in a sentence" reads the example. `GET /api/bee/rooms/{code}/say?turn=N` gives the word and sentence only to the player on that turn, only while it's live. Known limit: that player could read the word in DevTools.
- Score: right spelling +10, speed bonus +1 to +5, −3 per hint (first letter, then last), never below 0. Case, spaces, hyphens and apostrophes don't count.
- The API keeps the words (`bee_rooms` table, no browser access) and sends a word only after its turn. Browsers poll the room about once a second; every change saves only if the room's `version` hasn't moved. Turns that time out, or whose player left, end on the next read.
- A lobby closes after 30 quiet minutes. "Play again" opens one new room for the group (`nextCode`); the others see "Join the next game".

## Stack
- Frontend: Next.js (App Router) + TypeScript, plain CSS in `src/app/globals.css`. No UI library.
- Backend (later): Python (FastAPI) + Supabase/PostgreSQL, same as FSudoPay.
- Current MVP: NO backend. Seed data lives in `src/lib/seed.ts`; state lives in `src/lib/store.tsx` (React context + localStorage).
- Pages only talk to `useStore()`. When the backend arrives, replace the store internals with API calls and keep the hook's shape.

## Demo accounts (password `demo1234`)
- `admin@genarchives.test` (admin), `kyla@genarchives.test` (user)

## UI/UX rules
- Theme: editorial newsprint, tokens in `:root` of `globals.css`: page `#f7f4ed`, paper `#fcfbf7`, ink `#141413`, muted `#5c5952`, hairline `#d5cfc2`, strong rule `#1a1917`, one accent vermilion `#c8371d`. Square corners (2px max), no shadows, double rule under the masthead. Change colors there only.
- Fonts (self-hosted via @fontsource): Inter for headings and body, IBM Plex Mono for labels, numbers and buttons. Look: hairline-divided grids instead of floating cards, no tilted cards, short ease-out motion (transform and opacity only).
- Brand: text wordmark "Gen Archives" (`src/components/Logo.tsx`), no image logo in the UI. Favicon: `src/app/icon.svg` and `apple-icon.png`.
- System name is "Gen Archives" (not "GenZ Archives"). Use it in titles, labels, and copy.
- Animations must be smooth and cheap: animate `transform` and `opacity` only; no layout-thrashing, no scroll listeners for effects (use IntersectionObserver), no heavy animation libraries.
- Always respect `prefers-reduced-motion` (already handled globally).
- Mobile-first: test at 375px. Keep tap targets at least 40px.
- Copy tone: plain English, friendly, short. All user-facing text must be in English.

## Security notes for the real backend
- Passwords in seed are plaintext for demo only. Use Supabase Auth in production.
- Enforce roles on the API, not just in the UI (`Guard` is client-side only).
- Validate and length-limit all submitted text server-side; render as text (React escapes by default).
