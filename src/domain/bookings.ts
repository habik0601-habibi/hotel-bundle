// Booking rules: a booking is first *held* for 10 minutes while the guest
// pays, then *confirmed*. Run these inside store.transact() so "is a room
// free?" and "take it" happen as one step across all tabs.

import { makeCode, makeId } from '../core/ids'
import { canBook } from './availability'
import { todayKey } from './dates'
import { quoteStay, type QuoteInput } from './pricing'
import type { Booking, BookingSource, Fail, GuestInfo, HotelState, PaymentMethod } from './types'

export const HOLD_MS = 10 * 60 * 1000

export type HoldInput = Omit<QuoteInput, 'direct'> & { guest: GuestInfo; source: BookingSource; promo?: string }

export type HoldFail = 'invalid-dates' | 'sold-out' | 'bad-promo' | 'too-many-guests'

export function holdBooking(s: HotelState, i: HoldInput, now: number): { ok: true; booking: Booking } | Fail<HoldFail> {
  const promo = i.promo?.trim().toUpperCase() || null
  if (promo && !s.settings.promoCodes.includes(promo)) return { ok: false, reason: 'bad-promo' }
  const direct = i.source === 'website' || promo !== null

  const type = s.roomTypes.find((t) => t.id === i.typeId)
  if (!type) return { ok: false, reason: 'invalid-dates' }
  if (i.guest.guests > type.maxGuests || i.guest.guests < 1) return { ok: false, reason: 'too-many-guests' }

  const q = quoteStay(s, { typeId: i.typeId, checkIn: i.checkIn, checkOut: i.checkOut, addOnIds: i.addOnIds, direct }, todayKey(now))
  if (!q.ok) return { ok: false, reason: 'invalid-dates' }
  if (!canBook(s, i.typeId, i.checkIn, i.checkOut, now)) return { ok: false, reason: 'sold-out' }

  const booking: Booking = {
    id: makeId('bk'),
    code: uniqueCode(s),
    typeId: i.typeId,
    checkIn: i.checkIn,
    checkOut: i.checkOut,
    guest: { ...i.guest },
    addOnIds: [...i.addOnIds],
    source: i.source,
    direct,
    promo,
    status: 'held',
    holdExpiresAt: now + HOLD_MS,
    createdAt: now,
    quote: q.quote,
    payment: null,
    precheckin: null,
    roomNumber: null,
    checkedInAt: null,
    checkedOutAt: null,
    invoiceId: null,
  }
  s.bookings.push(booking)
  return { ok: true, booking }
}

function uniqueCode(s: HotelState): string {
  for (;;) {
    const code = makeCode('AH')
    if (!s.bookings.some((b) => b.code === code)) return code
  }
}

export function confirmBooking(
  s: HotelState,
  bookingId: string,
  payment: PaymentMethod,
  now: number,
): { ok: true; booking: Booking } | Fail<'expired' | 'not-found' | 'not-held'> {
  const b = s.bookings.find((x) => x.id === bookingId)
  if (!b) return { ok: false, reason: 'not-found' }
  if (b.status !== 'held') return { ok: false, reason: 'not-held' }
  if ((b.holdExpiresAt ?? 0) <= now) return { ok: false, reason: 'expired' }
  b.status = 'confirmed'
  b.payment = payment
  b.holdExpiresAt = null
  return { ok: true, booking: b }
}

export function cancelBooking(s: HotelState, bookingId: string): { ok: true } | Fail<'not-found' | 'not-cancellable'> {
  const b = s.bookings.find((x) => x.id === bookingId)
  if (!b) return { ok: false, reason: 'not-found' }
  if (b.status !== 'held' && b.status !== 'confirmed') return { ok: false, reason: 'not-cancellable' }
  b.status = 'cancelled'
  b.holdExpiresAt = null
  return { ok: true }
}

const lastDigits = (p: string) => p.replace(/\D/g, '').slice(-10)

export function findBooking(s: HotelState, code: string, phone?: string): Booking | null {
  const c = code.trim().toUpperCase()
  const b = s.bookings.find((x) => x.code === c) ?? null
  if (!b) return null
  if (phone !== undefined && lastDigits(phone) !== lastDigits(b.guest.phone)) return null
  return b
}
