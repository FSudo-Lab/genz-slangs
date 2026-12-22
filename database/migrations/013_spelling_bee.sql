-- GA-38: Slang Spelling Bee rooms (online, 2-4 players) and the Spelling Bee leaderboard totals.
-- A room holds every turn's word, so only the API (service role) may read it:
-- RLS is on and there are no policies.
-- Run after 001_profiles.sql. Safe to run again.

create table if not exists public.bee_rooms (
  code text primary key,
  host_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'lobby',
  rounds integer not null default 3,
  difficulty text not null default 'mixed',
  -- [{userId, username, character, score, left, winner}] in turn order
  players jsonb not null default '[]'::jsonb,
  -- [{userId, slangId, slug, word, meaning, example, hints, answer, correct, points, timedOut, skipped,
  --   startedAt, deadline, endedAt}]
  turns jsonb not null default '[]'::jsonb,
  current integer not null default 0,
  -- Goes up on every change; the API saves only if it hasn't moved since it read the room.
  version integer not null default 0,
  next_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz,
  constraint bee_rooms_code_check check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  constraint bee_rooms_status_check check (status in ('lobby', 'playing', 'finished', 'closed')),
  constraint bee_rooms_rounds_check check (rounds between 1 and 5),
  constraint bee_rooms_difficulty_check check (difficulty in ('easy', 'normal', 'hard', 'mixed')),
  constraint bee_rooms_players_check check (jsonb_array_length(players) <= 4)
);

create index if not exists bee_rooms_finished_idx
  on public.bee_rooms (status) where status = 'finished';

alter table public.bee_rooms enable row level security;

-- One row per player over finished games with 2+ players: total points, wins and games.
-- The API marks the winners when a game finishes (top score among players who stayed; a player left
-- alone wins). The API ranks these and leaves out admins.
create or replace function public.bee_totals()
returns table (user_id uuid, points bigint, wins bigint, games bigint)
language sql
stable
security definer
set search_path = public
as $$
  select
    (p->>'userId')::uuid,
    sum(coalesce((p->>'score')::int, 0)),
    count(*) filter (where coalesce((p->>'winner')::boolean, false)),
    count(*)
  from public.bee_rooms r
  cross join lateral jsonb_array_elements(r.players) p
  where r.status = 'finished' and jsonb_array_length(r.players) >= 2
  group by 1
$$;

revoke all on function public.bee_totals() from public, anon, authenticated;
grant execute on function public.bee_totals() to service_role;

notify pgrst, 'reload schema';
