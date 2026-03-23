/**
 * Enriquece endereço com dados oficiais do CEP (BrasilAPI) para melhorar
 * geocodificação no Nominatim quando o usuário só preenche parte dos campos.
 */
import type { AddressParts } from './addressBrazil'
import { normalizeCep } from './addressBrazil'

type BrasilApiCep = {
  message?: string
  state?: string
  city?: string
  neighborhood?: string
  street?: string
}

export async function enrichAddressPartsFromCep(
  parts: AddressParts,
): Promise<AddressParts> {
  const cep = normalizeCep(parts.cep)
  if (cep.length !== 8) return parts

  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 8000)
    const res = await fetch(`https://brasilapi.com.br/api/cep/v1/${cep}`, {
      signal: ctrl.signal,
    })
    clearTimeout(t)
    if (!res.ok) return parts
    const j = (await res.json()) as BrasilApiCep
    if (j.message) return parts

    return {
      street: parts.street.trim() || (j.street ?? '').trim() || '',
      number: parts.number,
      cep: parts.cep,
      neighborhood:
        parts.neighborhood.trim() || (j.neighborhood ?? '').trim() || '',
      city: parts.city.trim() || (j.city ?? '').trim() || '',
      state:
        parts.state.trim() ||
        (j.state ?? '').trim().toUpperCase().slice(0, 2) ||
        '',
    }
  } catch {
    return parts
  }
}
