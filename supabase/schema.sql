-- Delivery PWA — execute no SQL Editor do Supabase (Dashboard → SQL → New query)
-- Depois crie um usuário em Authentication → Users (apenas admin) ou use signUp uma vez.

create extension if not exists "pgcrypto";

-- Configuração da loja (uma linha, id = 1)
create table if not exists public.store_settings (
  id int primary key default 1 check (id = 1),
  store_street text not null default '',
  store_number text not null default '',
  store_cep text not null default '',
  store_neighborhood text not null default '',
  store_city text not null default '',
  store_state text not null default '',
  business_hours jsonb not null default '{}'::jsonb,
  store_lat double precision not null default -23.55052,
  store_lng double precision not null default -46.633308,
  delivery_fee_per_km numeric(12, 2) not null default 5.00,
  frete_valor_base numeric(12, 2) not null default 5.00,
  frete_km_inclusos numeric(12, 2) not null default 3.00,
  frete_valor_km_extra numeric(12, 2) not null default 2.00,
  store_whatsapp text not null default '5511999999999',
  n8n_webhook_url text,
  home_banner_url text,
  updated_at timestamptz default now()
);

insert into public.store_settings (id) values (1)
on conflict (id) do nothing;

-- Cardápio
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text default '',
  price numeric(12, 2) not null check (price >= 0),
  category text not null,
  image_url text,
  active boolean not null default true,
  sort_order int default 0,
  created_at timestamptz default now()
);

create index if not exists idx_products_category on public.products (category);
create index if not exists idx_products_active on public.products (active);

-- Pedidos
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  status text not null default 'pendente'
    check (status in ('pendente', 'confirmado_preparo', 'na_rua')),
  customer_name text not null,
  customer_whatsapp text not null,
  delivery_address text,
  delivery_lat double precision,
  delivery_lng double precision,
  fulfillment_mode text not null check (fulfillment_mode in ('entrega', 'retirada')),
  payment_method text not null,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(12, 2) not null,
  delivery_fee numeric(12, 2) not null default 0,
  route_distance_km numeric(12, 3),
  route_distance_m integer,
  total numeric(12, 2) not null,
  created_at timestamptz default now()
);

create index if not exists idx_orders_number on public.orders (order_number);
create index if not exists idx_orders_created on public.orders (created_at desc);

-- RLS
alter table public.products enable row level security;
alter table public.store_settings enable row level security;
alter table public.orders enable row level security;

drop policy if exists "products_select" on public.products;
create policy "products_select" on public.products
  for select using (active = true or auth.role() = 'authenticated');

drop policy if exists "products_insert" on public.products;
create policy "products_insert" on public.products
  for insert with check (auth.role() = 'authenticated');

drop policy if exists "products_update" on public.products;
create policy "products_update" on public.products
  for update using (auth.role() = 'authenticated');

drop policy if exists "products_delete" on public.products;
create policy "products_delete" on public.products
  for delete using (auth.role() = 'authenticated');

drop policy if exists "settings_select" on public.store_settings;
create policy "settings_select" on public.store_settings
  for select using (true);

drop policy if exists "settings_insert" on public.store_settings;
create policy "settings_insert" on public.store_settings
  for insert with check (auth.role() = 'authenticated');

drop policy if exists "settings_update" on public.store_settings;
create policy "settings_update" on public.store_settings
  for update using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

drop policy if exists "orders_insert_any" on public.orders;
create policy "orders_insert_any" on public.orders
  for insert with check (true);

drop policy if exists "orders_select_admin" on public.orders;
create policy "orders_select_admin" on public.orders
  for select using (auth.role() = 'authenticated');

drop policy if exists "orders_update_admin" on public.orders;
create policy "orders_update_admin" on public.orders
  for update using (auth.role() = 'authenticated');

drop policy if exists "orders_delete_admin" on public.orders;
create policy "orders_delete_admin" on public.orders
  for delete using (auth.role() = 'authenticated');

-- Busca pública: só número e status (via função; ignora RLS com SECURITY DEFINER)
create or replace function public.get_order_status(p_order_number text)
returns table (order_number text, status text)
language sql
stable
security definer
set search_path = public
as $$
  select o.order_number, o.status
  from public.orders o
  where upper(trim(o.order_number)) = upper(trim(p_order_number))
  limit 1;
$$;

grant execute on function public.get_order_status(text) to anon, authenticated;

-- Bucket de imagens (público leitura)
insert into storage.buckets (id, name, public)
values ('menu-images', 'menu-images', true)
on conflict (id) do nothing;

drop policy if exists "menu_images_read" on storage.objects;
create policy "menu_images_read" on storage.objects
  for select using (bucket_id = 'menu-images');

drop policy if exists "menu_images_insert" on storage.objects;
create policy "menu_images_insert" on storage.objects
  for insert with check (
    bucket_id = 'menu-images'
    and auth.role() = 'authenticated'
  );

drop policy if exists "menu_images_update" on storage.objects;
create policy "menu_images_update" on storage.objects
  for update using (
    bucket_id = 'menu-images'
    and auth.role() = 'authenticated'
  );

drop policy if exists "menu_images_delete" on storage.objects;
create policy "menu_images_delete" on storage.objects
  for delete using (
    bucket_id = 'menu-images'
    and auth.role() = 'authenticated'
  );
