import { describe, expect, it } from 'vitest'
import { memoryKV, memoryLock } from '../core/infra'
import { Store } from '../core/store'
import { buildSeed } from '../data/seed'
import { canBook } from './availability'
import { addDays, todayKey } from './dates'
import { cancelBooking, confirmBooking, findBooking, holdBooking, HOLD_MS, type HoldInput } from './bookings'
import type { HotelState } from './types'

const NOW = new Date(2026, 11, 10, 11, 0).getTime()
const TODAY = todayKey(NOW)
const FAR = addDays(TODAY, 60) // beyond seeded future bookings

/** Seed with only one suite in service and no suite bookings. */
function oneSuite(): HotelState {
  const s = buildSeed(NOW)
  s.bookings = s.bookings.filter((b) => b.typeId !== 'suite')
  for (const r of s.rooms) if (r.typeId === 'suite' && r.number !== '304') r.status = 'maintenance'
  return s
}

const input = (p: Partial<HoldInput> = {}): HoldInput => ({
  typeId: 'suite',
  checkIn: FAR,
  checkOut: addDays(FAR, 2),
  addOnIds: ['breakfast'],
  guest: { name: 'Zara Ahmed', phone: '+92 300 1234567', guests: 2 },
  source: 'website',
  ...p,
})

describe('bookings', () => {
  it('hold then confirm', () => {
    const s = oneSuite()
    const h = holdBooking(s, input(), NOW)
    if (!h.ok) throw new Error(h.reason)
    expect(h.booking.status).toBe('held')
    expect(h.booking.code).toMatch(/^AH-[A-Z2-9]{6}$/)
    expect(h.booking.holdExpiresAt).toBe(NOW + HOLD_MS)
    expect(h.booking.direct).toBe(true)
    const c = confirmBooking(s, h.booking.id, 'card', NOW + 60_000)
    if (!c.ok) throw new Error(c.reason)
    expect(c.booking).toMatchObject({ status: 'confirmed', payment: 'card', holdExpiresAt: null })
  })

  it('confirm after expiry fails', () => {
    const s = oneSuite()
    const h = holdBooking(s, input(), NOW)
    if (!h.ok) throw new Error(h.reason)
    const late = NOW + HOLD_MS + 1
    expect(confirmBooking(s, h.booking.id, 'card', late)).toEqual({ ok: false, reason: 'expired' })
    expect(canBook(s, 'suite', FAR, addDays(FAR, 2), late)).toBe(true)
    expect(holdBooking(s, input({ guest: { name: 'B', phone: '03001112222', guests: 1 } }), late).ok).toBe(true)
  })

  it('sold out', () => {
    const s = oneSuite()
    expect(holdBooking(s, input(), NOW).ok).toBe(true)
    expect(holdBooking(s, input({ checkIn: addDays(FAR, 1), checkOut: addDays(FAR, 3) }), NOW)).toEqual({ ok: false, reason: 'sold-out' })
  })

  it('last room race', async () => {
    const opts = { kv: memoryKV(), lock: memoryLock(), key: 'hb:t', version: 1, seed: oneSuite }
    const a = new Store<HotelState>(opts)
    const b = new Store<HotelState>(opts)
    const results = await Promise.all([a.transact((d) => holdBooking(d, input(), NOW)), b.transact((d) => holdBooking(d, input(), NOW))])
    expect(results.filter((r) => r.ok)).toHaveLength(1)
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, reason: 'sold-out' })
  })

  it('promo', () => {
    const s = oneSuite()
    const h = holdBooking(s, input({ source: 'desk', promo: 'direct10' }), NOW)
    expect(h.ok && h.booking.direct).toBe(true)
    expect(holdBooking(s, input({ source: 'desk', promo: 'NOPE', checkIn: addDays(FAR, 5), checkOut: addDays(FAR, 6) }), NOW)).toEqual({
      ok: false,
      reason: 'bad-promo',
    })
    const plain = holdBooking(s, input({ source: 'desk', checkIn: addDays(FAR, 7), checkOut: addDays(FAR, 8) }), NOW)
    expect(plain.ok && plain.booking.direct).toBe(false)
  })

  it('too many guests', () => {
    expect(holdBooking(oneSuite(), input({ typeId: 'standard', guest: { name: 'A', phone: '03001234567', guests: 3 } }), NOW)).toEqual({
      ok: false,
      reason: 'too-many-guests',
    })
  })

  it('invalid dates', () => {
    expect(holdBooking(oneSuite(), input({ checkIn: addDays(TODAY, -1), checkOut: TODAY }), NOW)).toEqual({ ok: false, reason: 'invalid-dates' })
  })

  it('cancel frees the room', () => {
    const s = oneSuite()
    const h = holdBooking(s, input(), NOW)
    if (!h.ok) throw new Error(h.reason)
    confirmBooking(s, h.booking.id, 'card', NOW)
    expect(cancelBooking(s, h.booking.id)).toEqual({ ok: true })
    expect(canBook(s, 'suite', FAR, addDays(FAR, 2), NOW)).toBe(true)
    expect(cancelBooking(s, h.booking.id)).toEqual({ ok: false, reason: 'not-cancellable' })
    expect(cancelBooking(s, 'nope')).toEqual({ ok: false, reason: 'not-found' })
  })

  it('findBooking', () => {
    const s = oneSuite()
    const h = holdBooking(s, input(), NOW)
    if (!h.ok) throw new Error(h.reason)
    expect(findBooking(s, h.booking.code.toLowerCase())?.id).toBe(h.booking.id)
    expect(findBooking(s, h.booking.code, '0300-1234567')?.id).toBe(h.booking.id)
    expect(findBooking(s, h.booking.code, '0311-9999999')).toBeNull()
  })
})
