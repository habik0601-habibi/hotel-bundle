// Numbers and controls for the owner's dashboard.

import { addDays, toKey } from './dates'
import type { BookingSource, DateKey, Fail, HotelState, Settings } from './types'

export interface Overview {
  totalRooms: number
  occupied: number
  arrivalsToday: number
  departuresToday: number
  incomeToday: number
  occupancyPct: number
  openOrders: number
  openIssues: number
}

const dayOf = (ms: number) => toKey(new Date(ms))

export function overview(s: HotelState, today: DateKey): Overview {
  const occupied = s.rooms.filter((r) => r.status === 'occupied').length
  const totalRooms = s.rooms.length
  return {
    totalRooms,
    occupied,
    arrivalsToday: s.bookings.filter((b) => b.checkIn === today && (b.status === 'confirmed' || b.status === 'checked_in')).length,
    departuresToday: s.bookings.filter((b) => b.checkOut === today && (b.status === 'checked_in' || (b.status === 'checked_out' && b.checkedOutAt && dayOf(b.checkedOutAt) === today))).length,
    incomeToday: s.invoices.filter((i) => i.paidAt && dayOf(i.paidAt) === today).reduce((t, i) => t + i.total, 0),
    occupancyPct: totalRooms ? Math.round((occupied / totalRooms) * 100) : 0,
    openOrders: s.orders.filter((o) => (o.status === 'new' || o.status === 'on_the_way')).length,
    openIssues: s.issues.filter((i) => !i.resolvedAt).length,
  }
}

export function salesByDay(s: HotelState, from: DateKey, days: number): { date: DateKey; total: number }[] {
  const out = Array.from({ length: days }, (_, i) => ({ date: addDays(from, i), total: 0 }))
  const idx = new Map(out.map((d, i) => [d.date, i]))
  for (const inv of s.invoices) {
    if (!inv.paidAt) continue
    const i = idx.get(dayOf(inv.paidAt))
    if (i !== undefined) out[i].total += inv.total
  }
  return out
}

export function sourceMix(s: HotelState, from: DateKey, days: number): Record<BookingSource, number> {
  const to = addDays(from, days)
  const mix: Record<BookingSource, number> = { website: 0, 'third-party': 0, desk: 0 }
  for (const b of s.bookings) {
    if (b.status === 'cancelled' || b.status === 'held') continue
    const d = dayOf(b.createdAt)
    if (d >= from && d < to) mix[b.source]++
  }
  return mix
}

/** Money earned from each extra, for stays that ended in the range. */
export function addOnRevenue(s: HotelState, from: DateKey, days: number): { addOnId: string; name: string; total: number }[] {
  const to = addDays(from, days)
  return s.addOns
    .map((a) => {
      let total = 0
      for (const b of s.bookings) {
        if (b.status !== 'checked_out' || b.checkOut < from || b.checkOut >= to) continue
        for (const l of b.quote.lines) if (l.label.startsWith(a.name) && l.amount > 0) total += l.amount
      }
      return { addOnId: a.id, name: a.name, total }
    })
    .sort((x, y) => y.total - x.total)
}

export function setRoomStatus(s: HotelState, roomNumber: string, status: 'vacant' | 'maintenance'): { ok: true } | Fail<'not-found' | 'occupied'> {
  const r = s.rooms.find((x) => x.number === roomNumber)
  if (!r) return { ok: false, reason: 'not-found' }
  if (r.status === 'occupied') return { ok: false, reason: 'occupied' }
  r.status = status
  return { ok: true }
}

export function adjustStock(s: HotelState, stockId: string, delta: number): { ok: true } | Fail<'not-found' | 'negative'> {
  const st = s.stock.find((x) => x.id === stockId)
  if (!st) return { ok: false, reason: 'not-found' }
  if (st.qty + delta < 0) return { ok: false, reason: 'negative' }
  st.qty += delta
  return { ok: true }
}

export function toggleShift(s: HotelState, staffId: string): { ok: true } | Fail<'not-found'> {
  const p = s.staff.find((x) => x.id === staffId)
  if (!p) return { ok: false, reason: 'not-found' }
  p.onShift = !p.onShift
  return { ok: true }
}

type EditableSettings = Partial<Pick<Settings, 'taxRate' | 'directDiscount' | 'wifiName' | 'wifiPassword' | 'googleReviewUrl' | 'promoCodes'>>

export function updateSettings(s: HotelState, patch: EditableSettings): { ok: true } | Fail<'invalid'> {
  const rateOk = (r: number | undefined) => r === undefined || (Number.isFinite(r) && r >= 0 && r <= 0.5)
  if (!rateOk(patch.taxRate) || !rateOk(patch.directDiscount)) return { ok: false, reason: 'invalid' }
  if (patch.wifiName !== undefined && !patch.wifiName.trim()) return { ok: false, reason: 'invalid' }
  const next = { ...patch }
  if (next.promoCodes) next.promoCodes = [...new Set(next.promoCodes.map((c) => c.trim().toUpperCase()).filter(Boolean))]
  Object.assign(s.settings, next)
  return { ok: true }
}

export function updatePrice(s: HotelState, kind: 'room' | 'addon' | 'menu', id: string, price: number): { ok: true } | Fail<'not-found' | 'invalid'> {
  if (!Number.isInteger(price) || price < 0) return { ok: false, reason: 'invalid' }
  const target = kind === 'room' ? s.roomTypes.find((x) => x.id === id) : kind === 'addon' ? s.addOns.find((x) => x.id === id) : s.menu.find((x) => x.id === id)
  if (!target) return { ok: false, reason: 'not-found' }
  if (kind === 'room') (target as { nightly: number }).nightly = price
  else (target as { price: number }).price = price
  return { ok: true }
}

export function tasksDoneToday(s: HotelState, staffId: string, today: DateKey): number {
  return s.orders.filter((o) => o.staffId === staffId && o.status === 'delivered' && dayOf(o.updatedAt) === today).length
}
