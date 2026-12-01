import { addDays, eachNight } from './dates'
import type { Booking, DateKey, HotelState, RoomTypeId } from './types'

/** Does this booking take up a room right now (ignoring which night)? */
export const blocksInventory = (b: Booking, now: number) =>
  b.status === 'confirmed' || b.status === 'checked_in' || (b.status === 'held' && (b.holdExpiresAt ?? 0) > now)

export function capacity(s: HotelState, typeId: RoomTypeId): number {
  return s.rooms.filter((r) => r.typeId === typeId && r.status !== 'maintenance').length
}

export function availableCount(s: HotelState, typeId: RoomTypeId, night: DateKey, now: number): number {
  let used = 0
  for (const b of s.bookings) if (b.typeId === typeId && b.checkIn <= night && night < b.checkOut && blocksInventory(b, now)) used++
  return Math.max(0, capacity(s, typeId) - used)
}

export function availabilityRange(s: HotelState, typeId: RoomTypeId, from: DateKey, days: number, now: number) {
  const out: { date: DateKey; left: number }[] = []
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i)
    out.push({ date, left: availableCount(s, typeId, date, now) })
  }
  return out
}

export function canBook(s: HotelState, typeId: RoomTypeId, checkIn: DateKey, checkOut: DateKey, now: number): boolean {
  return eachNight(checkIn, checkOut).every((n) => availableCount(s, typeId, n, now) >= 1)
}

/** Fewest rooms left on any night of the range. */
export function leftForRange(s: HotelState, typeId: RoomTypeId, checkIn: DateKey, checkOut: DateKey, now: number): number {
  const nights = eachNight(checkIn, checkOut)
  return nights.length ? Math.min(...nights.map((n) => availableCount(s, typeId, n, now))) : 0
}
