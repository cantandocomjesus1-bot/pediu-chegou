-- Execute PRIMEIRO no Supabase → SQL → New query → Run
-- Use este arquivo quando der: relation "public.store_settings" does not exist
-- (a tabela ainda não foi criada no projeto.)

create extension if not exists "pgcrypto";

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

alter table public.store_settings enable row level security;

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
