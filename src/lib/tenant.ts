import { isLocalDevHostname, isPlatformHostname } from './platformConfig'

/**
 * Slug vindo só do hostname (subdomínio), ex.: `loja.meudelivery.com.br` → `loja`.
 * Em `localhost` / IP local não há subdomínio → retorna null.
 */
export function extractSlugFromHostname(hostname: string): string | null {
  const normalized = hostname.trim().toLowerCase()
  if (!normalized) return null
  if (
    normalized === 'localhost' ||
    normalized.startsWith('127.') ||
    normalized === '0.0.0.0'
  ) {
    return null
  }

  const parts = normalized.split('.').filter(Boolean)
  if (parts.length < 3) return null
  const slug = parts[0]
  if (!slug || slug === 'www') return null
  return slug
}

/**
 * Slug do tenant: subdomínio da loja (ex. `loja.pediu-chegou.synapses-ia.com.br` → `loja`).
 * No host da plataforma (`VITE_PLATFORM_HOSTS`), a raiz pode usar `VITE_DEFAULT_TENANT_SLUG`
 * para abrir a Home dessa loja; se não houver slug, o TenantContext tenta uma única loja ativa.
 */
export function getEffectiveTenantSlug(hostname: string): string | null {
  if (isPlatformHostname(hostname)) {
    const fallback = import.meta.env.VITE_DEFAULT_TENANT_SLUG?.trim()
    if (fallback && fallback.length > 0) return fallback
    return null
  }

  const fromHost = extractSlugFromHostname(hostname)
  if (fromHost) return fromHost

  if (isLocalDevHostname(hostname)) {
    const fallback = import.meta.env.VITE_DEFAULT_TENANT_SLUG?.trim()
    if (fallback && fallback.length > 0) return fallback
  }
  return null
}
