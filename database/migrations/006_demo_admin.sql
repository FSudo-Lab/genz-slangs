-- Demo admin for local development.
-- Email: admin@genarchives.test
-- Password: demo1234
-- Username: archivist
-- Run after 001_profiles.sql. Safe to run again.

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  admin_id uuid;
begin
  select id into admin_id
  from auth.users
  where email = 'admin@genarchives.test';

  if admin_id is null then
    admin_id := gen_random_uuid();

    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      admin_id,
      'authenticated',
      'authenticated',
      'admin@genarchives.test',
      extensions.crypt('demo1234', extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"username":"archivist"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    );

    insert into auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    ) values (
      gen_random_uuid(),
      admin_id,
      jsonb_build_object('sub', admin_id::text, 'email', 'admin@genarchives.test'),
      'email',
      admin_id::text,
      now(),
      now(),
      now()
    );
  end if;

  insert into public.profiles (id, username, role)
  values (admin_id, 'archivist', 'admin')
  on conflict (id) do update
  set username = excluded.username,
      role = 'admin';
end $$;
