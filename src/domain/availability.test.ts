import { describe, expect, it } from 'vitest'
import { availabilityRange, availableCount, canBook } from './availability'
import type { Booking, HotelState, Room } from './types'

const NOW = 1_000_000
const room = (number: string, status: Room['status'] = 'vacant'): Room => ({ number, floor: 2, typeId: 'deluxe', status, token: null, bookingId: null })
const booking = (p: Partial<Booking>): Booking =>
  ({ id: 'b', typeId: 'deluxe', checkIn: '2026-12-10', checkOut: '2026-12-12', status: 'confirmed', holdExpiresAt: null, ...p }) as Booking

const make = (bookings: Booking[] = []) =>
  ({ rooms: [room('203'), room('204', 'maintenance')], bookings }) as unknown as HotelState

describe('availability', () => {
  it('counts capacity minus maintenance', () => {
    expect(availableCount(make(), 'deluxe', '2026-12-10', NOW)).toBe(1)
  })

  it('confirmed booking blocks its nights only', () => {
    const s = make([booking({})])
    expect(availableCount(s, 'deluxe', '2026-12-10', NOW)).toBe(0)
    expect(availableCount(s, 'deluxe', '2026-12-11', NOW)).toBe(0)
    expect(availableCount(s, 'deluxe', '2026-12-12', NOW)).toBe(1)
  })

  it('expired hold does not block', () => {
    expect(availableCount(make([booking({ status: 'held', holdExpiresAt: NOW - 1 })]), 'deluxe', '2026-12-10', NOW)).toBe(1)
    expect(availableCount(make([booking({ status: 'held', holdExpiresAt: NOW + 1000 })]), 'deluxe', '2026-12-10', NOW)).toBe(0)
  })

  it('cancelled and checked-out do not block', () => {
    expect(availableCount(make([booking({ status: 'cancelled' })]), 'deluxe', '2026-12-10', NOW)).toBe(1)
    expect(availableCount(make([booking({ status: 'checked_out' })]), 'deluxe', '2026-12-10', NOW)).toBe(1)
  })

  it('range and canBook', () => {
    const s = make([booking({})])
    expect(availabilityRange(s, 'deluxe', '2026-12-09', 4, NOW).map((d) => d.left)).toEqual([1, 0, 0, 1])
    expect(canBook(s, 'deluxe', '2026-12-08', '2026-12-10', NOW)).toBe(true)
    expect(canBook(s, 'deluxe', '2026-12-09', '2026-12-11', NOW)).toBe(false)
  })
})
