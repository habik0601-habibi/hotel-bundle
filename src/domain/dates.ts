import type { DateKey } from './types'

const pad = (n: number) => String(n).padStart(2, '0')

export const toKey = (d: Date): DateKey => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function fromKey(k: DateKey): Date {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const todayKey = (now: number = Date.now()): DateKey => toKey(new Date(now))

export function addDays(k: DateKey, n: number): DateKey {
  const d = fromKey(k)
  d.setDate(d.getDate() + n)
  return toKey(d)
}

/** Whole nights from a to b (noon-anchored so DST never skews it). */
export function nightsBetween(a: DateKey, b: DateKey): number {
  const noon = (k: DateKey) => {
    const d = fromKey(k)
    d.setHours(12)
    return d.getTime()
  }
  return Math.round((noon(b) - noon(a)) / 86_400_000)
}

/** Night keys from a (inclusive) to b (exclusive). */
export function eachNight(a: DateKey, b: DateKey): DateKey[] {
  const out: DateKey[] = []
  for (let k = a; k < b; k = addDays(k, 1)) out.push(k)
  return out
}

export const formatDate = (k: DateKey, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  fromKey(k).toLocaleDateString('en-GB', opts)
