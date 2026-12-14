# Gen Archives

Gen Z slang dictionary. MVP frontend with seed data (no backend yet).

## Run

### Frontend (`frontend/`)

```bash
cd frontend
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run typecheck
```

### Backend (`backend/`, optional local FastAPI scaffold)

On Windows, use these PowerShell commands:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

If PowerShell blocks `Activate.ps1`, run this once in that window, then activate again:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

The API is at `http://localhost:8000`. Swagger is at `http://localhost:8000/docs`.

Database keys stay in `backend/.env` only. That file is ignored by Git. Copy `backend/.env.example` if you need a new one, then paste the Supabase values from the dashboard. Do not commit `.env`, and do not put the service role key in the frontend.

## Demo accounts (password: `demo1234`)

| Role  | Email                       |
| ----- | --------------------------- |
| Admin | admin@genarchives.test     |
| User  | kyla@genarchives.test      |

Or sign up a new account (stored in localStorage). Footer has **Reset demo data**.

## Try this flow

1. Land on `/` as a guest. Search, open word pages, use the Archive and Top 10. No account needed.
   Click **+ Submit a word** → asks you to log in, then brings you back to `/submit`.
2. Log in as a user → **+ Submit** a word → shows as *Pending* in My Submissions.
3. Log out, log in as admin → **Review** → approve or reject (reason required).
4. Approved words show in the Archive. Rejected ones show the reason to the user, who can edit and resubmit.
5. Log back in as the user: the bell in the navbar shows a notification for every approve or reject (with the reason). Click one to open it, or **Mark all as read**.
6. Open word pages to raise views, then check **Top 10**.

## Structure

```
frontend/
  src/
    app/            routes (home, archive, word/[slug], leaderboard, login, signup, submit, my-submissions, admin)
    components/     Navbar, NotificationBell, SlangCard, Logo, WordField, SearchBox, CountUp, SubmitForm, AuthExperience, Guard, ...
    lib/
      types.ts      shared types
      seed.ts       seed users and slang
      store.tsx     mock backend (swap with FastAPI + Supabase later)
backend/
  app/              FastAPI app (routers, schemas, services, local repository + seed)
  tests/            pytest test suite
database/
  migrations/       SQL files to run in the Supabase SQL editor, in numeric order
```

See `AGENTS.md` for the product rules and UI conventions.
