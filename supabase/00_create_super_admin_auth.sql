-- =============================================================================
-- Executar ANTES de migration_multitenant.sql se ainda NÃO criou o utilizador
-- no painel Authentication.
--
-- 1) No SQL Editor, substitua SUA_SENHA_AQUI pela senha desejada (entre aspas).
-- 2) Run. Se der erro de coluna/schema, use em alternativa: Authentication → Users
--    → Add user → borgescaio1994@gmail.com → marcar "Auto Confirm User".
-- =============================================================================

create extension if not exists pgcrypto;

do $$
declare
  new_id uuid := gen_random_uuid();
  inst uuid;
begin
  if exists (
    select 1 from auth.users where lower(email) = lower('borgescaio1994@gmail.com')
  ) then
    raise notice 'Utilizador borgescaio1994@gmail.com já existe em auth.users.';
    return;
  end if;

  select id into inst from auth.instances limit 1;
  if inst is null then
    inst := '00000000-0000-0000-0000-000000000000'::uuid;
  end if;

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
    inst,
    new_id,
    'authenticated',
    'authenticated',
    'borgescaio1994@gmail.com',
    extensions.crypt('SUA_SENHA_AQUI', extensions.gen_salt('bf')),
    timezone('utc'::text, now()),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    '{}'::jsonb,
    timezone('utc'::text, now()),
    timezone('utc'::text, now()),
    '',
    '',
    '',
    ''
  );

  insert into auth.identities (
    id,
    user_id,
    provider_id,
    identity_data,
    provider,
    last_sign_in_at,
    created_at,
    updated_at
  ) values (
    gen_random_uuid(),
    new_id,
    'borgescaio1994@gmail.com',
    jsonb_build_object(
      'sub', new_id::text,
      'email', 'borgescaio1994@gmail.com',
      'email_verified', true,
      'phone_verified', false
    ),
    'email',
    timezone('utc'::text, now()),
    timezone('utc'::text, now()),
    timezone('utc'::text, now())
  );

  raise notice 'Utilizador borgescaio1994@gmail.com criado. Agora execute migration_multitenant.sql';
end $$;
