-- Categories managed by admins in the Word Library.
-- Run after 001_profiles.sql.

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  constraint categories_name_check check (
    char_length(btrim(name)) between 2 and 24
    and lower(btrim(name)) <> 'all'
  )
);

create unique index if not exists categories_name_lower_uidx
  on public.categories (lower(name));

alter table public.categories enable row level security;

drop policy if exists categories_select_all on public.categories;
create policy categories_select_all
  on public.categories
  for select
  to anon, authenticated
  using (true);

drop policy if exists categories_write_admin on public.categories;
create policy categories_write_admin
  on public.categories
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

insert into public.categories (name)
values
  ('Vibes'),
  ('Internet'),
  ('Relationships'),
  ('Compliments'),
  ('Pinoy'),
  ('Gaming'),
  ('Other')
on conflict ((lower(name))) do nothing;

grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.categories to service_role;
