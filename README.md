# genz-archives

Gen Z slang dictionary. MVP frontend with seed data (no backend yet).

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run typecheck
```

## Demo accounts (password: `demo1234`)

| Role  | Email                       |
| ----- | --------------------------- |
| Admin | admin@genzarchives.test     |
| User  | kyla@genzarchives.test      |

Or sign up a new account (stored in localStorage). Footer has **Reset demo data**.

## Try this flow

1. Land on `/` as a guest. Search, open word pages, use the Archive and Top 10. No account needed.
   Click **+ Submit a word** → asks you to log in, then brings you back to `/submit`.
2. Log in as a user → **+ Submit** a word → shows as *Pending* in My Submissions.
3. Log out, log in as admin → **Review** → approve or reject (reason required).
4. Approved words show in the Archive. Rejected ones show the reason to the user, who can edit and resubmit.
5. Open word pages to raise views, then check **Top 10**.

## Structure

```
src/
  app/            routes (home, archive, word/[slug], leaderboard, login, signup, submit, my-submissions, admin)
  components/     Navbar, SlangCard, Logo, WordField, SearchBox, CountUp, SubmitForm, AuthExperience, Guard, ...
  lib/
    types.ts      shared types
    seed.ts       seed users and slang
    store.tsx     mock backend (swap with FastAPI + Supabase later)
```

See `AGENTS.md` for the product rules and UI conventions.
