-- Banner da página inicial (foto trocável pelo admin)
alter table public.store_settings
  add column if not exists home_banner_url text;

comment on column public.store_settings.home_banner_url is 'URL pública da imagem do hero na home (Supabase Storage).';
