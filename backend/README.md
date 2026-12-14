# Gen Archives — FastAPI Backend

FastAPI backend scaffold for Gen Archives. Runs locally using a seeded in-memory + JSON store (`data/db.json`) and temporary HMAC bearer tokens—no Supabase account or database setup required yet.

## Structure

```
backend/
  app/
    core/           config, utils (slugify, safe URLs), temporary local token/password hashing
    schemas/        Pydantic v2 models aligned with src/lib/types.ts (camelCase JSON)
    repositories/   DataRepository protocol + LocalJsonRepository (swap with Supabase later)
    services/       slang validation, moderation, leaderboard, ad schedule & publish validation
    routers/        health, auth, slangs, leaderboard, notifications, ads
    dependencies.py auth guards (get_current_user, require_admin) and repo provider
    seed.py         seed users and slangs matching src/lib/seed.ts
    main.py         FastAPI app + CORS setup
  tests/            pytest test suite
  .env.example
  requirements.txt
```

## Run locally (Windows PowerShell)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

On Windows, use the commands above. If PowerShell blocks `Activate.ps1`, run this once in that window, then activate again:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

- Health check: `http://localhost:8000/health`
- Swagger UI: `http://localhost:8000/docs`
- Secrets: copy `.env.example` to `.env` and paste the Supabase values there. `.env` is gitignored. Never commit it, and never put the service role key in the frontend.
- Demo accounts (password `demo1234`): `admin@genarchives.test`, `kyla@genarchives.test`

## Run tests

```powershell
cd backend
.\.venv\Scripts\python -m pytest -v
```

## Plugging in Supabase later

1. Add a `SupabaseRepository` implementing `DataRepository` in `app/repositories/`.
2. Update `get_repo()` in `app/dependencies.py` to return `SupabaseRepository` when `SUPABASE_URL` is configured.
3. Update `get_optional_user()` in `app/dependencies.py` (and `app/routers/auth.py`) to verify Supabase Auth JWTs instead of local HMAC tokens.
