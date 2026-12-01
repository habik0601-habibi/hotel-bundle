// Arrival and in-stay rules: online check-in, one-tap check-in at the desk,
// walk-ins, room-QR orders (with stock) and private issue reports.

import { makeId, makeToken } from '../core/ids'
import { confirmBooking, holdBooking, type HoldFail, type HoldInput } from './bookings'
import { todayKey } from './dates'
import type { Booking, Department, Fail, HotelState, Issue, Order, OrderLine, PaymentMethod, Precheckin, Room, RoomTypeId } from './types'

export function submitPrecheckin(
  s: HotelState,
  bookingId: string,
  p: Omit<Precheckin, 'at'>,
  now: number,
): { ok: true } | Fail<'not-found' | 'wrong-status' | 'missing-id'> {
  const b = s.bookings.find((x) => x.id === bookingId)
  if (!b) return { ok: false, reason: 'not-found' }
  if (b.status !== 'confirmed') return { ok: false, reason: 'wrong-status' }
  if (!p.idNumber.trim()) return { ok: false, reason: 'missing-id' }
  b.precheckin = { ...p, idNumber: p.idNumber.trim(), coGuests: p.coGuests.map((c) => c.trim()).filter(Boolean), at: now }
  return { ok: true }
}

/** Lowest-numbered clean, empty room of this type. */
export function suggestRoom(s: HotelState, typeId: RoomTypeId): Room | null {
  return s.rooms.filter((r) => r.typeId === typeId && r.status === 'vacant').sort((a, b) => Number(a.number) - Number(b.number))[0] ?? null
}

export function checkIn(
  s: HotelState,
  bookingId: string,
  now: number,
  roomNumber?: string,
  rand?: () => number,
): { ok: true; room: Room } | Fail<'not-found' | 'wrong-status' | 'not-arrival-day' | 'no-clean-room' | 'room-unavailable'> {
  const b = s.bookings.find((x) => x.id === bookingId)
  if (!b) return { ok: false, reason: 'not-found' }
  if (b.status !== 'confirmed') return { ok: false, reason: 'wrong-status' }
  const today = todayKey(now)
  if (today < b.checkIn || today >= b.checkOut) return { ok: false, reason: 'not-arrival-day' }

  let room: Room | null
  if (roomNumber) {
    room = s.rooms.find((r) => r.number === roomNumber) ?? null
    if (!room || room.typeId !== b.typeId || room.status !== 'vacant') return { ok: false, reason: 'room-unavailable' }
  } else {
    room = suggestRoom(s, b.typeId)
    if (!room) return { ok: false, reason: 'no-clean-room' }
  }
  room.status = 'occupied'
  room.token = uniqueToken(s, rand)
  room.bookingId = b.id
  b.status = 'checked_in'
  b.roomNumber = room.number
  b.checkedInAt = now
  return { ok: true, room }
}

function uniqueToken(s: HotelState, rand?: () => number) {
  for (;;) {
    const t = makeToken(rand)
    if (!s.rooms.some((r) => r.token === t)) return t
  }
}

/** A guest at the desk with no booking: book and confirm in one step. */
export function createWalkIn(s: HotelState, i: HoldInput, payment: PaymentMethod, now: number): { ok: true; booking: Booking } | Fail<HoldFail> {
  const h = holdBooking(s, { ...i, source: 'desk' }, now)
  if (!h.ok) return h
  const c = confirmBooking(s, h.booking.id, payment, now)
  if (!c.ok) throw new Error(`walk-in confirm failed: ${c.reason}`)
  return c
}

/** The room and guest behind a room-QR token, only while that guest is checked in. */
export function roomByToken(s: HotelState, token: string): { room: Room; booking: Booking } | null {
  const room = s.rooms.find((r) => r.token === token && r.status === 'occupied')
  if (!room) return null
  const booking = s.bookings.find((b) => b.id === room.bookingId && b.status === 'checked_in')
  return booking ? { room, booking } : null
}

export function placeOrder(
  s: HotelState,
  token: string,
  lines: { itemId: string; qty: number }[],
  note: string,
  now: number,
): { ok: true; orders: Order[] } | Fail<'stale-token' | 'empty' | 'out-of-stock' | 'unknown-item'> {
  const at = roomByToken(s, token)
  if (!at) return { ok: false, reason: 'stale-token' }
  const wanted = lines.filter((l) => l.qty > 0)
  if (!wanted.length) return { ok: false, reason: 'empty' }

  const items = wanted.map((l) => ({ l, item: s.menu.find((m) => m.id === l.itemId) }))
  if (items.some((x) => !x.item)) return { ok: false, reason: 'unknown-item' }

  // Check every stock line before taking anything, so an order is all-or-nothing.
  const need = new Map<string, number>()
  for (const { l, item } of items) if (item!.stockId) need.set(item!.stockId, (need.get(item!.stockId) ?? 0) + l.qty)
  for (const [stockId, qty] of need) {
    const st = s.stock.find((x) => x.id === stockId)
    if (!st || st.qty < qty) return { ok: false, reason: 'out-of-stock' }
  }
  for (const [stockId, qty] of need) s.stock.find((x) => x.id === stockId)!.qty -= qty

  const byDept = new Map<Department, OrderLine[]>()
  for (const { l, item } of items) {
    const arr = byDept.get(item!.department) ?? []
    arr.push({ itemId: item!.id, name: item!.name, qty: l.qty, price: item!.price })
    byDept.set(item!.department, arr)
  }
  const orders: Order[] = [...byDept].map(([department, ls]) => ({
    id: makeId('or'),
    roomNumber: at.room.number,
    bookingId: at.booking.id,
    department,
    lines: ls,
    note: note.trim(),
    status: 'new',
    staffId: null,
    createdAt: now,
    updatedAt: now,
  }))
  s.orders.push(...orders)
  return { ok: true, orders }
}

const NEXT: Record<Order['status'], Order['status'] | null> = { new: 'on_the_way', on_the_way: 'delivered', delivered: null, cancelled: null }

/**
 * Move an order one step on. Pass `from` (the status the staff member saw) so
 * two people clicking at once can't skip a step.
 */
export function advanceOrder(
  s: HotelState,
  orderId: string,
  now: number,
  from?: Order['status'],
): { ok: true; order: Order } | Fail<'not-found' | 'already-delivered' | 'cancelled' | 'moved-on'> {
  const o = s.orders.find((x) => x.id === orderId)
  if (!o) return { ok: false, reason: 'not-found' }
  if (o.status === 'cancelled') return { ok: false, reason: 'cancelled' }
  if (from && o.status !== from) return { ok: false, reason: 'moved-on' }
  const next = NEXT[o.status]
  if (!next) return { ok: false, reason: 'already-delivered' }
  o.status = next
  o.updatedAt = now
  return { ok: true, order: o }
}

/** Cancel an order that hasn't been delivered: stock goes back, nothing is billed. */
export function cancelOrder(s: HotelState, orderId: string, now: number): { ok: true } | Fail<'not-found' | 'not-open'> {
  const o = s.orders.find((x) => x.id === orderId)
  if (!o) return { ok: false, reason: 'not-found' }
  if (o.status !== 'new' && o.status !== 'on_the_way') return { ok: false, reason: 'not-open' }
  for (const l of o.lines) {
    const stockId = s.menu.find((m) => m.id === l.itemId)?.stockId
    const st = stockId && s.stock.find((x) => x.id === stockId)
    if (st) st.qty += l.qty
  }
  o.status = 'cancelled'
  o.updatedAt = now
  return { ok: true }
}

export function assignOrder(s: HotelState, orderId: string, staffId: string | null): { ok: true } | Fail<'not-found'> {
  const o = s.orders.find((x) => x.id === orderId)
  if (!o) return { ok: false, reason: 'not-found' }
  o.staffId = staffId
  return { ok: true }
}

export function reportIssue(s: HotelState, token: string, text: string, now: number): { ok: true; issue: Issue } | Fail<'stale-token' | 'empty'> {
  const at = roomByToken(s, token)
  if (!at) return { ok: false, reason: 'stale-token' }
  if (!text.trim()) return { ok: false, reason: 'empty' }
  const issue: Issue = { id: makeId('is'), roomNumber: at.room.number, bookingId: at.booking.id, text: text.trim(), at: now, resolvedAt: null }
  s.issues.push(issue)
  return { ok: true, issue }
}

export function resolveIssue(s: HotelState, issueId: string, now: number): { ok: true } | Fail<'not-found'> {
  const i = s.issues.find((x) => x.id === issueId)
  if (!i) return { ok: false, reason: 'not-found' }
  i.resolvedAt = now
  return { ok: true }
}

/**
 * Walk-in at the desk: book, confirm and check in as one step. Checks for a
 * clean room first, so a failure leaves no half-made booking behind.
 */
export function walkInAndCheckIn(s: HotelState, i: HoldInput, payment: PaymentMethod, now: number): { ok: true; room: Room } | Fail<HoldFail | 'no-clean-room'> {
  if (!suggestRoom(s, i.typeId)) return { ok: false, reason: 'no-clean-room' }
  const w = createWalkIn(s, i, payment, now)
  if (!w.ok) return w
  const c = checkIn(s, w.booking.id, now)
  if (!c.ok) throw new Error(`walk-in check-in failed: ${c.reason}`)
  return c
}

/**
 * Reception check-in. For a guest who did not check in online, the ID number
 * typed at the desk is saved only if the check-in itself succeeds.
 */
export function deskCheckIn(
  s: HotelState,
  bookingId: string,
  now: number,
  roomNumber?: string,
  idNumber?: string,
): ReturnType<typeof checkIn> | Fail<'missing-id'> {
  const b = s.bookings.find((x) => x.id === bookingId)
  const needsId = !!b && !b.precheckin
  if (needsId && !idNumber?.trim()) return { ok: false, reason: 'missing-id' }
  const r = checkIn(s, bookingId, now, roomNumber)
  if (r.ok && needsId) b!.precheckin = { idKind: 'cnic', idNumber: idNumber!.trim(), coGuests: [], arrivalTime: 'At desk', idImageKey: null, at: now }
  return r
}
