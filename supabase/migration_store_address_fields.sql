-- Endereço da loja em campos separados. Só use se store_settings JÁ EXISTIR.
-- Se a tabela não existir, rode primeiro: migration_create_store_settings.sql

alter table public.store_settings add column if not exists store_street text not null default '';
alter table public.store_settings add column if not exists store_number text not null default '';
alter table public.store_settings add column if not exists store_cep text not null default '';
alter table public.store_settings add column if not exists store_neighborhood text not null default '';
alter table public.store_settings add column if not exists store_city text not null default '';
alter table public.store_settings add column if not exists store_state text not null default '';

-- Opcional: remover coluna antiga após migrar dados manualmente
-- alter table public.store_settings drop column if exists store_address;
