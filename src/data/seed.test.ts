import { describe, expect, it } from 'vitest'
import { availableCount } from '../domain/availability'
import { todayKey } from '../domain/dates'
import { buildSeed } from './seed'

const T = new Date(2026, 11, 10, 11, 0).getTime()

describe('buildSeed', () => {
  const s = buildSeed(T)

  it('is deterministic', () => {
    expect(buildSeed(T)).toEqual(s)
  })

  it('has 18 rooms: 8 standard, 6 deluxe, 4 suites', () => {
    expect(s.rooms).toHaveLength(18)
    const count = (t: string) => s.rooms.filter((r) => r.typeId === t).length
    expect([count('standard'), count('deluxe'), count('suite')]).toEqual([8, 6, 4])
  })

  it('in-house guests sit in occupied rooms with tokens', () => {
    const inHouse = s.bookings.filter((b) => b.status === 'checked_in')
    expect(inHouse).toHaveLength(11)
    for (const b of inHouse) {
      const r = s.rooms.find((x) => x.number === b.roomNumber)!
      expect(r.status).toBe('occupied')
      expect(r.token).toMatch(/^[a-z2-9]{10}$/)
      expect(r.bookingId).toBe(b.id)
    }
    expect(s.rooms.filter((r) => r.status === 'occupied')).toHaveLength(11)
    expect(s.rooms.find((r) => r.number === '106')!.status).toBe('maintenance')
    expect(s.rooms.filter((r) => r.status === 'cleaning')).toHaveLength(2)
  })

  it('every past stay has a paid invoice with a unique number', () => {
    const past = s.bookings.filter((b) => b.status === 'checked_out')
    expect(past.length).toBeGreaterThan(30)
    for (const b of past) {
      const inv = s.invoices.find((i) => i.id === b.invoiceId)!
      expect(inv.paidAt).not.toBeNull()
    }
    const numbers = s.invoices.map((i) => i.number)
    expect(new Set(numbers).size).toBe(numbers.length)
    expect(s.settings.invoiceSeq).toBe(s.invoices.length + 1)
  })

  it('has arrivals, departures, open orders, feedback and an open issue today', () => {
    const today = todayKey(T)
    expect(s.bookings.filter((b) => b.status === 'confirmed' && b.checkIn === today)).toHaveLength(3)
    expect(s.bookings.filter((b) => b.status === 'checked_in' && b.checkOut === today)).toHaveLength(2)
    expect(s.bookings.filter((b) => b.status === 'confirmed' && b.checkIn === today && b.precheckin)).toHaveLength(1)
    expect(s.orders.filter((o) => o.status !== 'delivered').length).toBeGreaterThanOrEqual(3)
    expect(s.feedback.length).toBeGreaterThanOrEqual(12)
    expect(s.issues.filter((i) => !i.resolvedAt)).toHaveLength(1)
  })

  it('is never overbooked today', () => {
    for (const t of ['standard', 'deluxe', 'suite'] as const) {
      const cap = s.rooms.filter((r) => r.typeId === t && r.status !== 'maintenance').length
      const used = s.bookings.filter((b) => b.typeId === t && ['confirmed', 'checked_in'].includes(b.status) && b.checkIn <= todayKey(T) && b.checkOut > todayKey(T)).length
      expect(used).toBeLessThanOrEqual(cap)
      expect(availableCount(s, t, todayKey(T), T)).toBe(cap - used)
    }
  })
})
