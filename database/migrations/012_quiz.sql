-- GA-38: slang quiz rounds and the quiz leaderboard totals.
-- A round holds its questions with the correct answers, so only the API (service role) may read it:
-- RLS is on and there are no policies.
-- Run after 001_profiles.sql. Safe to run again.

create table if not exists public.quiz_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- [{type, slangId, slug, word, prompt, choices, answerIndex, chosenIndex}]
  questions jsonb not null,
  score integer not null default 0,
  answered integer not null default 0,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  constraint quiz_rounds_score_check check (score >= 0 and score <= answered),
  constraint quiz_rounds_answered_check check (answered >= 0 and answered <= jsonb_array_length(questions))
);

create index if not exists quiz_rounds_user_idx
  on public.quiz_rounds (user_id, created_at desc);

alter table public.quiz_rounds enable row level security;

-- One row per player: total correct answers, total answers, and finished rounds.
-- The API ranks these and leaves out admins.
create or replace function public.quiz_totals()
returns table (user_id uuid, score bigint, answered bigint, rounds bigint)
language sql
stable
security definer
set search_path = public
as $$
  select
    q.user_id,
    sum(q.score),
    sum(q.answered),
    count(*) filter (where q.finished_at is not null)
  from public.quiz_rounds q
  group by q.user_id
$$;

revoke all on function public.quiz_totals() from public, anon, authenticated;
grant execute on function public.quiz_totals() to service_role;

notify pgrst, 'reload schema';
