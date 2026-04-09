/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  /** E-mail de contato (recomendado no User-Agent do Nominatim) */
  readonly VITE_CONTACT_EMAIL?: string
  /** URL pública HTTPS do site (deploy + uso no app) */
  readonly VITE_PUBLIC_URL?: string
  /**
   * Só desenvolvimento em localhost: slug da loja em `establishments` (sem subdomínio no host).
   * Em produção com subdomínio, deixe vazio para o slug vir do hostname.
   */
  readonly VITE_DEFAULT_TENANT_SLUG?: string
  /** Host(s) da plataforma (capa + super admin), separados por vírgula — ex.: pediu-chegou.synapses-ia.com.br */
  readonly VITE_PLATFORM_HOSTS?: string
  /** E-mail do super admin (padrão no código: borgescaio1994@gmail.com) */
  readonly VITE_SUPER_ADMIN_EMAIL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
