/** Horários por dia da semana; períodos vazios = dia fechado */

export type DayKey =
  | 'mon'
  | 'tue'
  | 'wed'
  | 'thu'
  | 'fri'
  | 'sat'
  | 'sun'

export type HourPeriod = { open: string; close: string }

export type BusinessHours = Record<DayKey, { periods: HourPeriod[] }>

export const DAY_ORDER: { key: DayKey; label: string }[] = [
  { key: 'mon', label: 'Segunda-feira' },
  { key: 'tue', label: 'Terça-feira' },
  { key: 'wed', label: 'Quarta-feira' },
  { key: 'thu', label: 'Quinta-feira' },
  { key: 'fri', label: 'Sexta-feira' },
  { key: 'sat', label: 'Sábado' },
  { key: 'sun', label: 'Domingo' },
]

const KEYS: DayKey[] = DAY_ORDER.map((d) => d.key)

export function emptyBusinessHours(): BusinessHours {
  return Object.fromEntries(
    KEYS.map((k) => [k, { periods: [] as HourPeriod[] }]),
  ) as BusinessHours
}

export function parseBusinessHours(raw: unknown): BusinessHours {
  const base = emptyBusinessHours()
  if (!raw || typeof raw !== 'object') return base
  const o = raw as Record<string, unknown>
  for (const k of KEYS) {
    const d = o[k]
    if (!d || typeof d !== 'object') continue
    const periods = (d as { periods?: unknown }).periods
    if (!Array.isArray(periods)) continue
    base[k].periods = periods
      .map((p) => {
        if (!p || typeof p !== 'object') return null
        const open = String((p as HourPeriod).open ?? '').slice(0, 5)
        const close = String((p as HourPeriod).close ?? '').slice(0, 5)
        if (!open || !close) return null
        return { open, close }
      })
      .filter((x): x is HourPeriod => x != null)
  }
  return base
}

/** Texto para exibição no site (rodapé etc.) */
export function formatBusinessHoursForFooter(
  bh: BusinessHours,
): { day: string; hours: string }[] {
  return DAY_ORDER.map(({ key, label }) => {
    const periods = bh[key].periods
    if (periods.length === 0) {
      return { day: label, hours: 'Fechado' }
    }
    const text = periods
      .map((p) => `${p.open} às ${p.close}`)
      .join(' · ')
    return { day: label, hours: text }
  })
}
