-- In-app notifications for the author of a submission.
-- Created when a word is received, approved, or rejected.
-- Run after 003_slangs.sql.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  slang_id uuid not null references public.slangs (id) on delete cascade,
  slug text not null,
  type text not null,
  title text not null,
  message text not null,
  created_at timestamptz not null default now(),
  read boolean not null default false,
  constraint notifications_type_check check (type in ('submitted', 'approved', 'rejected'))
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

create or replace function public.notify_slang_author()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  notice_type text;
  notice_title text;
  notice_message text;
begin
  if tg_op = 'INSERT' then
    notice_type := 'submitted';
  elsif new.status is distinct from old.status and new.status in ('approved', 'rejected') then
    notice_type := new.status;
  else
    return new;
  end if;

  if notice_type = 'submitted' then
    notice_title := 'Submission received';
    notice_message := '"' || new.word || '" is now waiting for admin review.';
  elsif notice_type = 'approved' then
    notice_title := 'Approved!';
    notice_message := '"' || new.word || '" is now live in the archive.';
  else
    notice_title := 'Rejected';
    notice_message := '"' || new.word || '" was rejected: ' || coalesce(new.rejection_reason, '');
  end if;

  insert into public.notifications (user_id, slang_id, slug, type, title, message)
  values (new.author_id, new.id, new.slug, notice_type, notice_title, notice_message);

  return new;
end;
$$;

drop trigger if exists slangs_notify_author on public.slangs;
create trigger slangs_notify_author
  after insert or update of status, rejection_reason on public.slangs
  for each row
  execute function public.notify_slang_author();

drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own
  on public.notifications
  for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

create or replace function public.protect_notification_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if new.user_id is distinct from old.user_id
     or new.slang_id is distinct from old.slang_id
     or new.slug is distinct from old.slug
     or new.type is distinct from old.type
     or new.title is distinct from old.title
     or new.message is distinct from old.message
     or new.created_at is distinct from old.created_at then
    raise exception 'You can only mark your own notification as read';
  end if;

  return new;
end;
$$;

drop trigger if exists notifications_protect_update on public.notifications;
create trigger notifications_protect_update
  before update on public.notifications
  for each row
  execute function public.protect_notification_update();

drop policy if exists notifications_mark_read on public.notifications;
create policy notifications_mark_read
  on public.notifications
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, update on public.notifications to authenticated;
grant select, insert, update, delete on public.notifications to service_role;
