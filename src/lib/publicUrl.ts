/** URL canónica do site em produção (`VITE_PUBLIC_URL` no `.env`) ou a origem atual. */
export function publicSiteUrl(): string {
  const u = import.meta.env.VITE_PUBLIC_URL?.trim()
  if (u) return u.replace(/\/+$/, '')
  if (typeof window !== 'undefined') return window.location.origin
  return ''
}
