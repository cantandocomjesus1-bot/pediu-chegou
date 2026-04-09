create extension if not exists "pgcrypto";

create table if not exists public.establishments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  owner_id uuid not null references auth.users (id) on delete cascade,
  logo_url text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now()
);

alter table public.establishments enable row level security;

drop policy if exists "establishments_public_select" on public.establishments;
create policy "establishments_public_select" on public.establishments
  for select using (true);

drop policy if exists "establishments_owner_manage" on public.establishments;
create policy "establishments_owner_manage" on public.establishments
  for all
  using (
    owner_id = auth.uid()
    or lower(coalesce(auth.jwt() ->> 'email', '')) = 'borgescaio1994@gmail.com'
  )
  with check (
    owner_id = auth.uid()
    or lower(coalesce(auth.jwt() ->> 'email', '')) = 'borgescaio1994@gmail.com'
  );

do $$
declare
  default_establishment uuid;
  super_uid uuid;
begin
  select id into default_establishment
  from public.establishments
  order by created_at
  limit 1;

  if default_establishment is null then
    select id into super_uid
    from auth.users
    where lower(email) = 'borgescaio1994@gmail.com'
    limit 1;

    if super_uid is null then
      raise exception
        'Utilizador borgescaio1994@gmail.com não encontrado em auth.users. Opções: (1) Authentication → Users → Add user, e-mail exato, marcar Auto Confirm; ou (2) executar antes supabase/00_create_super_admin_auth.sql (substituir SUA_SENHA_AQUI). Depois volte a correr este script.';
    end if;

    insert into public.establishments (name, slug, owner_id, status)
    values ('Loja Principal', 'loja-principal', super_uid, 'active')
    returning id into default_establishment;
  end if;

  alter table public.products add column if not exists establishment_id uuid;
  update public.products
  set establishment_id = default_establishment
  where establishment_id is null;
  alter table public.products alter column establishment_id set not null;
  if not exists (
    select 1 from pg_constraint where conname = 'products_establishment_id_fkey'
  ) then
    alter table public.products
      add constraint products_establishment_id_fkey
      foreign key (establishment_id) references public.establishments (id) on delete cascade;
  end if;

  alter table public.orders add column if not exists establishment_id uuid;
  update public.orders
  set establishment_id = default_establishment
  where establishment_id is null;
  alter table public.orders alter column establishment_id set not null;
  if not exists (
    select 1 from pg_constraint where conname = 'orders_establishment_id_fkey'
  ) then
    alter table public.orders
      add constraint orders_establishment_id_fkey
      foreign key (establishment_id) references public.establishments (id) on delete cascade;
  end if;

  alter table public.store_settings add column if not exists establishment_id uuid;
  alter table public.store_settings drop constraint if exists store_settings_id_check;
  alter table public.store_settings drop constraint if exists store_settings_pkey;
  create sequence if not exists public.store_settings_id_seq;
  alter table public.store_settings
    alter column id set default nextval('public.store_settings_id_seq');

  update public.store_settings
  set establishment_id = default_establishment
  where establishment_id is null;
  alter table public.store_settings alter column establishment_id set not null;
  if not exists (
    select 1 from pg_constraint where conname = 'store_settings_establishment_id_fkey'
  ) then
    alter table public.store_settings
      add constraint store_settings_establishment_id_fkey
      foreign key (establishment_id) references public.establishments (id) on delete cascade;
  end if;
end $$;

create unique index if not exists store_settings_establishment_uidx
  on public.store_settings (establishment_id);

create or replace function public.create_default_store_settings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.store_settings (establishment_id)
  values (new.id)
  on conflict (establishment_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_establishment_create_settings on public.establishments;
create trigger trg_establishment_create_settings
after insert on public.establishments
for each row
execute function public.create_default_store_settings();

drop policy if exists "products_tenant_read" on public.products;
create policy "products_tenant_read" on public.products
  for select using (true);
drop policy if exists "products_owner_manage" on public.products;
create policy "products_owner_manage" on public.products
  for all
  using (
    exists (
      select 1
      from public.establishments e
      where e.id = products.establishment_id
        and (
          e.owner_id = auth.uid()
          or lower(coalesce(auth.jwt() ->> 'email', '')) = 'borgescaio1994@gmail.com'
        )
    )
  )
  with check (
    exists (
      select 1
      from public.establishments e
      where e.id = products.establishment_id
        and (
          e.owner_id = auth.uid()
          or lower(coalesce(auth.jwt() ->> 'email', '')) = 'borgescaio1994@gmail.com'
        )
    )
  );

drop policy if exists "orders_owner_manage" on public.orders;
create policy "orders_owner_manage" on public.orders
  for all
  using (
    exists (
      select 1
      from public.establishments e
      where e.id = orders.establishment_id
        and (
          e.owner_id = auth.uid()
          or lower(coalesce(auth.jwt() ->> 'email', '')) = 'borgescaio1994@gmail.com'
        )
    )
  )
  with check (
    exists (
      select 1
      from public.establishments e
      where e.id = orders.establishment_id
        and (
          e.owner_id = auth.uid()
          or lower(coalesce(auth.jwt() ->> 'email', '')) = 'borgescaio1994@gmail.com'
        )
    )
  );

drop policy if exists "store_settings_owner_manage" on public.store_settings;
create policy "store_settings_owner_manage" on public.store_settings
  for all
  using (
    exists (
      select 1
      from public.establishments e
      where e.id = store_settings.establishment_id
        and (
          e.owner_id = auth.uid()
          or lower(coalesce(auth.jwt() ->> 'email', '')) = 'borgescaio1994@gmail.com'
        )
    )
  )
  with check (
    exists (
      select 1
      from public.establishments e
      where e.id = store_settings.establishment_id
        and (
          e.owner_id = auth.uid()
          or lower(coalesce(auth.jwt() ->> 'email', '')) = 'borgescaio1994@gmail.com'
        )
    )
  );

-- Cardápio / home: qualquer visitante lê config da loja (por establishment_id na query)
drop policy if exists "settings_select" on public.store_settings;
drop policy if exists "store_settings_select_public" on public.store_settings;
create policy "store_settings_select_public" on public.store_settings
  for select using (true);

alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.store_settings enable row level security;

-- Checkout e “Buscar pedido” sem login (chave anon no browser)
drop policy if exists "orders_anon_insert" on public.orders;
create policy "orders_anon_insert" on public.orders
  for insert to anon, authenticated
  with check (
    establishment_id is not null
    and exists (
      select 1 from public.establishments e
      where e.id = orders.establishment_id and e.status = 'active'
    )
  );

drop policy if exists "orders_anon_select" on public.orders;
create policy "orders_anon_select" on public.orders
  for select to anon, authenticated
  using (true);

create or replace function public.find_user_id_by_email(p_email text)
returns uuid
language sql
security definer
set search_path = public
as $$
  select id
  from auth.users
  where lower(email) = lower(trim(p_email))
  limit 1;
$$;

revoke all on function public.find_user_id_by_email(text) from public;
grant execute on function public.find_user_id_by_email(text) to authenticated;
grant execute on function public.find_user_id_by_email(text) to service_role;
