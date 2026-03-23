-- Se a coluna ainda não existir (projeto antigo), execute no SQL Editor do Supabase.
alter table public.store_settings
  add column if not exists n8n_webhook_url text;
