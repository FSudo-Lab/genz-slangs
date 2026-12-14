-- Ads Manager: draft ads, creatives, and draft or published placements.
-- Run after 001_profiles.sql.

create table if not exists public.ads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  size text not null,
  active boolean not null default true,
  starts_at date,
  duration_days integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ads_name_check check (char_length(btrim(name)) between 1 and 80),
  constraint ads_size_check check (size in ('leaderboard', 'rectangle', 'banner')),
  constraint ads_duration_check check (duration_days is null or duration_days > 0)
);

create table if not exists public.ad_creatives (
  id uuid primary key default gen_random_uuid(),
  ad_id uuid not null references public.ads (id) on delete cascade,
  position integer not null default 0,
  media_type text,
  media_url text,
  media_name text,
  link_url text,
  constraint ad_creatives_media_type_check check (
    media_type is null or media_type in ('image', 'video')
  ),
  constraint ad_creatives_position_check check (position >= 0)
);

create table if not exists public.ad_placements (
  id uuid primary key default gen_random_uuid(),
  zone_key text not null,
  ad_id uuid not null references public.ads (id) on delete cascade,
  position integer not null default 0,
  is_published boolean not null default false,
  constraint ad_placements_zone_check check (
    zone_key in (
      'home:hero-bottom',
      'archive:above-grid',
      'archive:below-grid',
      'archive:sidebar',
      'leaderboard:above-podium',
      'leaderboard:below-list',
      'word:below-hero',
      'word:below-details',
      'word:below-related'
    )
  ),
  constraint ad_placements_position_check check (position >= 0),
  constraint ad_placements_unique unique (zone_key, ad_id, is_published)
);

create index if not exists ad_placements_zone_idx
  on public.ad_placements (zone_key, is_published, position);

alter table public.ads enable row level security;
alter table public.ad_creatives enable row level security;
alter table public.ad_placements enable row level security;

drop trigger if exists ads_touch_updated_at on public.ads;
create trigger ads_touch_updated_at
  before update on public.ads
  for each row
  execute function public.touch_updated_at();

drop policy if exists ads_admin_all on public.ads;
create policy ads_admin_all
  on public.ads
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists ads_public_published on public.ads;
create policy ads_public_published
  on public.ads
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.ad_placements
      where ad_id = id
        and is_published = true
    )
  );

drop policy if exists ad_creatives_admin_all on public.ad_creatives;
create policy ad_creatives_admin_all
  on public.ad_creatives
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists ad_creatives_public_published on public.ad_creatives;
create policy ad_creatives_public_published
  on public.ad_creatives
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.ad_placements
      where ad_id = ad_creatives.ad_id
        and is_published = true
    )
  );

drop policy if exists ad_placements_admin_all on public.ad_placements;
create policy ad_placements_admin_all
  on public.ad_placements
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists ad_placements_public_published on public.ad_placements;
create policy ad_placements_public_published
  on public.ad_placements
  for select
  to anon, authenticated
  using (is_published = true);

grant select on public.ads to anon, authenticated;
grant insert, update, delete on public.ads to authenticated;
grant select, insert, update, delete on public.ads to service_role;

grant select on public.ad_creatives to anon, authenticated;
grant insert, update, delete on public.ad_creatives to authenticated;
grant select, insert, update, delete on public.ad_creatives to service_role;

grant select on public.ad_placements to anon, authenticated;
grant insert, update, delete on public.ad_placements to authenticated;
grant select, insert, update, delete on public.ad_placements to service_role;
