/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  /** E-mail de contato (recomendado no User-Agent do Nominatim) */
  readonly VITE_CONTACT_EMAIL?: string
  /** URL pública HTTPS do site (deploy + uso no app) */
  readonly VITE_PUBLIC_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
