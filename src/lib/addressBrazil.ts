/** Montagem de endereço brasileiro para exibição e geocodificação (Nominatim). */

export type AddressParts = {
  street: string
  number: string
  cep: string
  neighborhood: string
  city: string
  state: string
}

export function normalizeCep(cep: string): string {
  return cep.replace(/\D/g, '').slice(0, 8)
}

/** Uma linha para pedido / WhatsApp */
export function formatAddressLine(p: AddressParts): string {
  const cep = normalizeCep(p.cep)
  const cepFmt = cep.length === 8 ? `${cep.slice(0, 5)}-${cep.slice(5)}` : cep
  const line1 = [p.street.trim(), p.number.trim()].filter(Boolean).join(', ')
  const bits = [
    line1,
    p.neighborhood.trim(),
    [p.city.trim(), p.state.trim().toUpperCase()].filter(Boolean).join(' - '),
    cepFmt ? `CEP ${cepFmt}` : '',
  ].filter(Boolean)
  return bits.join(' · ')
}

/** Texto para busca no mapa (loja ou cliente) */
export function buildGeocodeQuery(p: AddressParts): string | null {
  const city = p.city.trim()
  const street = p.street.trim()
  const cep = normalizeCep(p.cep)
  if (cep.length < 8 && !city && !street) return null

  const line1 = [street, p.number.trim()].filter(Boolean).join(', ')
  const bairro = p.neighborhood.trim()
  const uf = p.state.trim().toUpperCase()
  const cepFmt =
    cep.length === 8 ? `${cep.slice(0, 5)}-${cep.slice(5)}` : cep || ''

  const bits = [
    line1,
    bairro,
    [city, uf].filter(Boolean).join(' - '),
    cepFmt ? `CEP ${cepFmt}` : '',
    'Brasil',
  ].filter(Boolean)
  return bits.join(', ')
}

/** Dados mínimos para tentar geocodificar no Nominatim */
export function canAttemptGeocode(p: AddressParts): boolean {
  const cep = normalizeCep(p.cep)
  if (cep.length === 8) return true
  const city = p.city.trim()
  const state = p.state.trim()
  const street = p.street.trim()
  if (city && state) return true
  if (city && street) return true
  return false
}

/** Várias consultas para o Nominatim (tentar em ordem até uma retornar resultado). */
export function geocodeQueryVariants(p: AddressParts): string[] {
  const city = p.city.trim()
  const uf = p.state.trim().toUpperCase()
  const cep = normalizeCep(p.cep)
  const street = [p.street.trim(), p.number.trim()].filter(Boolean).join(', ')
  const bairro = p.neighborhood.trim()
  const cepFmt =
    cep.length === 8 ? `${cep.slice(0, 5)}-${cep.slice(5)}` : ''

  const out: string[] = []
  const full = buildGeocodeQuery(p)
  if (full) out.push(full)

  if (cep.length === 8 && city) {
    out.push(`${cepFmt}, ${city}, ${uf}, Brasil`)
    out.push(`${cep} ${city} ${uf} Brasil`)
    out.push(`${cepFmt} ${city}`)
  }
  if (street && city && uf) {
    out.push(`${street}, ${bairro ? `${bairro}, ` : ''}${city}, ${uf}, Brasil`)
  }
  if (city && uf) {
    out.push(`${city}, ${uf}, Brasil`)
  }
  if (cep.length === 8) {
    out.push(`CEP ${cepFmt}, Brasil`)
    out.push(`${cepFmt}, Brasil`)
  }
  return [...new Set(out.map((s) => s.trim()).filter(Boolean))]
}
