-- Safe profile creation trigger for Google OAuth sign-ins (GA-26).
-- Ensures Google emails with invalid characters, short/long prefixes, or
-- duplicate usernames always produce a valid, unique public.profiles row
-- without affecting existing accounts linked by verified email.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_name text;
  base_name text;
  candidate text;
  suffix int := 0;
begin
  raw_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'member'
  );

  -- Strip characters not allowed by profiles_username_check (A-Z, a-z, 0-9, ., _).
  base_name := regexp_replace(raw_name, '[^A-Za-z0-9._]', '', 'g');
  if char_length(base_name) < 2 then
    base_name := 'user_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;
  base_name := left(base_name, 24);
  candidate := base_name;

  -- Resolve case-insensitive username collisions deterministically.
  while exists (select 1 from public.profiles where lower(username) = lower(candidate)) loop
    suffix := suffix + 1;
    if suffix > 20 then
      candidate := left(base_name, 17) || '_' || substr(replace(new.id::text, '-', ''), 1, 6);
      exit;
    end if;
    candidate := left(base_name, 24 - char_length(suffix::text) - 1) || '_' || suffix::text;
  end loop;

  insert into public.profiles (id, username)
  values (new.id, candidate)
  on conflict (id) do nothing;

  return new;
end;
$$;
