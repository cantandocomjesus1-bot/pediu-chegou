-- =============================================================================
-- PROJETO VAZIO NO SUPABASE — executar no SQL Editor (ordem: 1)
-- Antes: Authentication → Users → criar utilizador borgescaio1994@gmail.com
-- Depois: migration_multitenant.sql (2), migration_home_banner.sql (3), seed (4)
-- =============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Produtos (cardápio)
-- ---------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price numeric(12, 2) not null,
  category text not null,
  image_url text,
  active boolean not null default true,
  sort_order int default 0,
  created_at timestamptz default now()
);

-- ---------------------------------------------------------------------------
-- Pedidos
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null,
  status text not null default 'pendente',
  customer_name text not null,
  customer_whatsapp text not null,
  delivery_address text,
  delivery_lat double precision,
  delivery_lng double precision,
  fulfillment_mode text not null,
  payment_method text not null,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(12, 2) not null,
  delivery_fee numeric(12, 2) not null default 0,
  route_distance_km double precision,
  route_distance_m double precision,
  total numeric(12, 2) not null,
  created_at timestamptz default now(),
  constraint orders_order_number_key unique (order_number),
  constraint orders_status_check check (
    status in ('pendente', 'confirmado_preparo', 'na_rua')
  ),
  constraint orders_fulfillment_check check (
    fulfillment_mode in ('entrega', 'retirada')
  )
);

create index if not exists orders_order_number_idx on public.orders (order_number);

-- ---------------------------------------------------------------------------
-- Configuração da loja (formato legado; migration_multitenant adiciona tenant)
-- ---------------------------------------------------------------------------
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
  store_whatsapp text not null default '5511999999999',
  n8n_webhook_url text,
  updated_at timestamptz default now()
);

insert into public.store_settings (id) values (1)
on conflict (id) do nothing;

-- Sem RLS nesta fase: migration_multitenant ativa políticas depois.
