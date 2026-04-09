/** E-mail padrão do super admin da plataforma (sobrescreva com VITE_SUPER_ADMIN_EMAIL). */
export const DEFAULT_SUPER_ADMIN_EMAIL = 'borgescaio1994@gmail.com'

export function getSuperAdminEmail(): string {
  const e = import.meta.env.VITE_SUPER_ADMIN_EMAIL?.trim().toLowerCase()
  return e && e.length > 0 ? e : DEFAULT_SUPER_ADMIN_EMAIL
}

export function isLocalDevHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase()
  return h === 'localhost' || h.startsWith('127.') || h === '0.0.0.0'
}

/** Hostnames onde o app é só a “capa” da plataforma (sem tenant = primeiro rótulo não é loja). */
export function isPlatformHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase()
  const raw = import.meta.env.VITE_PLATFORM_HOSTS ?? ''
  const list = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
  return list.includes(h)
}
