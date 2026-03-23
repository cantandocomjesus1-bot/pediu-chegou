/**
 * Regras de frete (camada de domínio / “service”; o app é SPA sem backend próprio).
 */
import type { StoreSettingsRow } from './supabase'

/** Taxa fixa em R$ por quilômetro (distância da rota × valor). */
export type FreteConfig = {
  valorPorKm: number
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100
}

/**
 * Frete = km da rota × R$ por km.
 */
export function calcularValorFrete(
  distanciaMetros: number,
  cfg: FreteConfig,
): number {
  if (!Number.isFinite(distanciaMetros) || distanciaMetros < 0) {
    return 0
  }
  const km = distanciaMetros / 1000
  return roundMoney(km * cfg.valorPorKm)
}

export function freteConfigFromSettings(s: StoreSettingsRow): FreteConfig {
  const v =
    Number(s.delivery_fee_per_km ?? s.frete_valor_km_extra ?? 2) || 2
  return { valorPorKm: v }
}
