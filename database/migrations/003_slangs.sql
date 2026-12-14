-- Slang submissions, public archive rows, and related-word links.
-- A slug can exist again only after it has been rejected.
-- Run after 002_categories.sql.

create table if not exists public.slangs (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  word text not null,
  meaning text not null,
  example text not null,
  origin text not null default '',
  category_id uuid not null references public.categories (id),
  author_id uuid not null references public.profiles (id),
  status text not null default 'pending',
  views integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id),
  rejection_reason text,
  constraint slangs_slug_check check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint slangs_word_check check (char_length(btrim(word)) between 2 and 40),
  constraint slangs_meaning_check check (char_length(btrim(meaning)) between 10 and 280),
  constraint slangs_example_check check (char_length(btrim(example)) between 5 and 160),
  constraint slangs_origin_check check (char_length(origin) <= 160),
  constraint slangs_status_check check (status in ('pending', 'approved', 'rejected')),
  constraint slangs_views_check check (views >= 0),
  constraint slangs_review_check check (
    (
      status = 'pending'
      and rejection_reason is null
    )
    or (
      status = 'approved'
      and rejection_reason is null
      and reviewed_at is not null
      and reviewed_by is not null
    )
    or (
      status = 'rejected'
      and reviewed_at is not null
      and reviewed_by is not null
      and rejection_reason is not null
      and char_length(btrim(rejection_reason)) between 5 and 240
    )
  )
);

create unique index if not exists slangs_open_slug_uidx
  on public.slangs (slug)
  where status in ('pending', 'approved');

create index if not exists slangs_author_idx on public.slangs (author_id);
create index if not exists slangs_category_idx on public.slangs (category_id);
create index if not exists slangs_status_created_idx on public.slangs (status, created_at desc);

create table if not exists public.slang_relations (
  slang_id uuid not null references public.slangs (id) on delete cascade,
  related_slang_id uuid not null references public.slangs (id) on delete cascade,
  primary key (slang_id, related_slang_id),
  constraint slang_relations_not_self check (slang_id <> related_slang_id)
);

create index if not exists slang_relations_related_idx
  on public.slang_relations (related_slang_id);

alter table public.slangs enable row level security;
alter table public.slang_relations enable row level security;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists slangs_touch_updated_at on public.slangs;
create trigger slangs_touch_updated_at
  before update on public.slangs
  for each row
  execute function public.touch_updated_at();

create or replace function public.protect_slang_changes()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if new.author_id is distinct from old.author_id
     or new.views is distinct from old.views
     or new.reviewed_by is distinct from old.reviewed_by
     or new.status = 'approved'
     or new.status = 'rejected' then
    raise exception 'Only an admin can publish, reject, or change review fields';
  end if;

  return new;
end;
$$;

drop trigger if exists slangs_protect_changes on public.slangs;
create trigger slangs_protect_changes
  before update on public.slangs
  for each row
  execute function public.protect_slang_changes();

create or replace function public.limit_related_words()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  related_status text;
  link_count integer;
begin
  select status into related_status
  from public.slangs
  where id = new.related_slang_id;

  if related_status is distinct from 'approved' then
    raise exception 'Related words must already be approved';
  end if;

  select count(*) into link_count
  from public.slang_relations
  where slang_id = new.slang_id;

  if link_count >= 5 then
    raise exception 'A word can connect to at most 5 other words';
  end if;

  return new;
end;
$$;

drop trigger if exists slang_relations_limit on public.slang_relations;
create trigger slang_relations_limit
  before insert on public.slang_relations
  for each row
  execute function public.limit_related_words();

create or replace function public.record_slang_view(target_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  next_views integer;
begin
  update public.slangs
  set views = views + 1
  where id = target_id
    and status = 'approved'
  returning views into next_views;

  return next_views;
end;
$$;

revoke all on function public.record_slang_view(uuid) from public;
grant execute on function public.record_slang_view(uuid) to anon, authenticated, service_role;

drop policy if exists slangs_select_visible on public.slangs;
create policy slangs_select_visible
  on public.slangs
  for select
  to anon, authenticated
  using (
    status = 'approved'
    or author_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists slangs_insert_own on public.slangs;
create policy slangs_insert_own
  on public.slangs
  for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and status = 'pending'
    and reviewed_at is null
    and reviewed_by is null
    and rejection_reason is null
  );

drop policy if exists slangs_update_own_or_admin on public.slangs;
create policy slangs_update_own_or_admin
  on public.slangs
  for update
  to authenticated
  using (author_id = auth.uid() or public.is_admin())
  with check (author_id = auth.uid() or public.is_admin());

drop policy if exists slang_relations_select on public.slang_relations;
create policy slang_relations_select
  on public.slang_relations
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.slangs
      where id = slang_id
        and (
          status = 'approved'
          or author_id = auth.uid()
          or public.is_admin()
        )
    )
  );

drop policy if exists slang_relations_write on public.slang_relations;
create policy slang_relations_write
  on public.slang_relations
  for all
  to authenticated
  using (
    public.is_admin()
    or exists (
      select 1
      from public.slangs
      where id = slang_id
        and author_id = auth.uid()
        and status in ('pending', 'rejected')
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1
      from public.slangs
      where id = slang_id
        and author_id = auth.uid()
        and status in ('pending', 'rejected')
    )
  );

grant select on public.slangs to anon, authenticated;
grant insert, update on public.slangs to authenticated;
grant select, insert, update, delete on public.slangs to service_role;

grant select on public.slang_relations to anon, authenticated;
grant insert, update, delete on public.slang_relations to authenticated;
grant select, insert, update, delete on public.slang_relations to service_role;
