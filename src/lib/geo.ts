/** Geocodificação Nominatim (OSM) + rota OSRM — 100% gratuito */

import type { AddressParts } from './addressBrazil'
import {
  buildGeocodeQuery,
  geocodeQueryVariants,
  normalizeCep,
} from './addressBrazil'
import { enrichAddressPartsFromCep } from './cepBrasil'

export type GeocodeResult = {
  lat: number
  lon: number
  displayName: string
}

function nominatimUserAgent(): string {
  const email = import.meta.env.VITE_CONTACT_EMAIL?.trim()
  if (email) {
    return `DeliveryPWA/1.0 (contact: ${email})`
  }
  return 'DeliveryPWA/1.0 (https://www.openstreetmap.org/copyright)'
}

function nominatimHeaders(): HeadersInit {
  return {
    Accept: 'application/json',
    'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
    'User-Agent': nominatimUserAgent(),
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

async function nominatimFetch(
  url: URL,
  signal?: AbortSignal,
): Promise<GeocodeResult | null> {
  const res = await fetch(url.toString(), {
    signal,
    headers: nominatimHeaders(),
  })
  if (!res.ok) return null
  const data = (await res.json()) as Array<{
    lat: string
    lon: string
    display_name: string
  }>
  const first = data[0]
  if (!first) return null
  return {
    lat: parseFloat(first.lat),
    lon: parseFloat(first.lon),
    displayName: first.display_name,
  }
}

/** Uma busca livre (parâmetro q) */
export async function geocodeAddress(
  query: string,
  signal?: AbortSignal,
): Promise<GeocodeResult | null> {
  const q = query.trim()
  if (!q) return null
  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.searchParams.set('format', 'json')
  url.searchParams.set('limit', '1')
  url.searchParams.set('q', q)
  url.searchParams.set('countrycodes', 'br')
  return nominatimFetch(url, signal)
}

/** Fallback quando o Nominatim não retorna (Photon / Komoot, uso moderado). */
async function photonGeocode(
  query: string,
  signal?: AbortSignal,
): Promise<GeocodeResult | null> {
  const q = query.trim()
  if (!q) return null
  const url = new URL('https://photon.komoot.io/api/')
  url.searchParams.set('q', q)
  url.searchParams.set('limit', '1')
  url.searchParams.set('lang', 'pt')
  try {
    const res = await fetch(url.toString(), { signal })
    if (!res.ok) return null
    const data = (await res.json()) as {
      features?: Array<{
        geometry: { coordinates: [number, number] }
        properties?: { name?: string }
      }>
    }
    const f = data.features?.[0]
    if (!f?.geometry?.coordinates) return null
    const [lon, lat] = f.geometry.coordinates
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
    return {
      lat,
      lon,
      displayName: String(f.properties?.name ?? q),
    }
  } catch {
    return null
  }
}

/**
 * Geocodificação focada em endereços brasileiros: busca estruturada + várias
 * consultas até encontrar (política Nominatim: ~1 req/s entre tentativas).
 */
export async function geocodeBrazil(
  parts: AddressParts,
  signal?: AbortSignal,
): Promise<GeocodeResult | null> {
  const merged = await enrichAddressPartsFromCep(parts)

  const city = merged.city.trim()
  const state = merged.state.trim().toUpperCase()
  const cep = normalizeCep(merged.cep)
  const streetLine = [merged.street.trim(), merged.number.trim()]
    .filter(Boolean)
    .join(', ')
  const bairro = merged.neighborhood.trim()

  const attempts: URL[] = []

  /* 0) Só CEP (quando ainda não há cidade no cadastro) */
  if (cep.length === 8) {
    const u = new URL('https://nominatim.openstreetmap.org/search')
    u.searchParams.set('format', 'json')
    u.searchParams.set('limit', '1')
    u.searchParams.set('countrycodes', 'br')
    u.searchParams.set('addressdetails', '1')
    u.searchParams.set('postalcode', cep)
    attempts.push(u)
  }

  /* 1) Busca estruturada (costuma funcionar melhor que uma única string) */
  if (city && state) {
    const u = new URL('https://nominatim.openstreetmap.org/search')
    u.searchParams.set('format', 'json')
    u.searchParams.set('limit', '1')
    u.searchParams.set('countrycodes', 'br')
    u.searchParams.set('addressdetails', '1')
    if (streetLine) u.searchParams.set('street', streetLine)
    if (bairro) u.searchParams.set('suburb', bairro)
    u.searchParams.set('city', city)
    u.searchParams.set('state', state)
    if (cep.length === 8) u.searchParams.set('postalcode', cep)
    attempts.push(u)
  }

  /* 2) Estruturada sem bairro (evita conflito em alguns municípios) */
  if (city && state && streetLine) {
    const u = new URL('https://nominatim.openstreetmap.org/search')
    u.searchParams.set('format', 'json')
    u.searchParams.set('limit', '1')
    u.searchParams.set('countrycodes', 'br')
    u.searchParams.set('addressdetails', '1')
    u.searchParams.set('street', streetLine)
    u.searchParams.set('city', city)
    u.searchParams.set('state', state)
    if (cep.length === 8) u.searchParams.set('postalcode', cep)
    attempts.push(u)
  }

  /* 3) Consultas em texto (q) */
  for (const q of geocodeQueryVariants(merged)) {
    const u = new URL('https://nominatim.openstreetmap.org/search')
    u.searchParams.set('format', 'json')
    u.searchParams.set('limit', '1')
    u.searchParams.set('q', q)
    u.searchParams.set('countrycodes', 'br')
    attempts.push(u)
  }

  const seen = new Set<string>()
  let i = 0
  for (const url of attempts) {
    const key = url.toString()
    if (seen.has(key)) continue
    seen.add(key)
    if (i > 0) await delay(1100)
    i++
    const result = await nominatimFetch(url, signal)
    if (result) return result
  }

  const fullQ = buildGeocodeQuery(merged)
  if (fullQ) {
    const p = await photonGeocode(fullQ, signal)
    if (p) return p
  }
  if (city && state) {
    const line = [streetLine, bairro].filter(Boolean).join(', ')
    const p2 = await photonGeocode(
      line ? `${line}, ${city}, ${state}, Brasil` : `${city}, ${state}, Brasil`,
      signal,
    )
    if (p2) return p2
  }
  if (cep.length === 8) {
    const fmt = `${cep.slice(0, 5)}-${cep.slice(5)}`
    const p3 = await photonGeocode(`CEP ${fmt}, Brasil`, signal)
    if (p3) return p3
  }

  return null
}

/**
 * Distância de condução em metros (OSRM público).
 * Fallback: Haversine em linha reta se a rota falhar.
 */
export async function routeDrivingDistanceMeters(
  fromLon: number,
  fromLat: number,
  toLon: number,
  toLat: number,
): Promise<number> {
  const path = `${fromLon},${fromLat};${toLon},${toLat}`
  const url = `https://router.project-osrm.org/route/v1/driving/${path}?overview=false`
  try {
    const res = await fetch(url)
    if (res.ok) {
      const data = (await res.json()) as {
        routes?: Array<{ distance: number }>
      }
      const m = data.routes?.[0]?.distance
      if (m != null && !Number.isNaN(m)) return m
    }
  } catch {
    /* fallback Haversine */
  }
  const km = haversineKm(fromLat, fromLon, toLat, toLon)
  return Math.round(km * 1000)
}

/** Distância em km (compat) */
export async function routeDistanceKm(
  fromLon: number,
  fromLat: number,
  toLon: number,
  toLat: number,
): Promise<number | null> {
  const m = await routeDrivingDistanceMeters(
    fromLon,
    fromLat,
    toLon,
    toLat,
  )
  return m / 1000
}

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}
