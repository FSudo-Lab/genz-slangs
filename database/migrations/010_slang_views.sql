-- GA-33: record every counted word view, so repeat views are not counted again.
-- A signed-in user counts once per word, ever. A guest counts once per word per browser
-- every 24 hours (the API picks the window). slangs.views is kept equal to the number of
-- rows here for that word.
-- Run after 003_slangs.sql. Safe to run again.

create table if not exists public.slang_views (
  id uuid primary key default gen_random_uuid(),
  slang_id uuid not null references public.slangs (id) on delete cascade,
  -- "user:<profile id>" for signed-in users, "guest:<hash>" for guests (no raw IP is stored).
  viewer_key text not null,
  viewed_at timestamptz not null default now(),
  constraint slang_views_viewer_key_check check (char_length(viewer_key) between 3 and 100)
);

create index if not exists slang_views_lookup_idx
  on public.slang_views (slang_id, viewer_key, viewed_at desc);

-- Only the API (service role) reads or writes this table. No policies means browsers can't.
alter table public.slang_views enable row level security;

-- Count a view only if this viewer has no view of this word inside the window
-- (p_window_seconds null = never count again). The lock makes two requests at the
-- same moment count once.
create or replace function public.record_slang_view(
  p_slang_id uuid,
  p_viewer_key text,
  p_window_seconds integer default null
)
returns table (views integer, counted boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_views integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_slang_id::text || '|' || p_viewer_key, 0));

  if exists (
    select 1
    from public.slang_views v
    where v.slang_id = p_slang_id
      and v.viewer_key = p_viewer_key
      and (p_window_seconds is null or v.viewed_at > now() - make_interval(secs => p_window_seconds))
  ) then
    select s.views into v_views from public.slangs s where s.id = p_slang_id;
    return query select v_views, false;
    return;
  end if;

  insert into public.slang_views (slang_id, viewer_key) values (p_slang_id, p_viewer_key);
  update public.slangs s set views = s.views + 1 where s.id = p_slang_id returning s.views into v_views;
  return query select v_views, true;
end;
$$;

revoke all on function public.record_slang_view(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.record_slang_view(uuid, text, integer) to service_role;

-- Start counting from the recorded views only: the old demo counts are dropped, so every
-- word's count (and the Top 10) matches this table.
update public.slangs s
set views = (select count(*) from public.slang_views v where v.slang_id = s.id)
where s.views <> (select count(*) from public.slang_views v where v.slang_id = s.id);

-- Let the API see the new function right away.
notify pgrst, 'reload schema';
