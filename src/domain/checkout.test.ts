import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { confirmBooking, holdBooking } from './bookings'
import { amountDue, buildInvoiceLines, checkOut, completeHousekeeping, normalisePkPhone, payInvoice, submitFeedback, whatsappLink } from './checkout'
import { addDays, todayKey } from './dates'
import { advanceOrder, cancelOrder, checkIn, placeOrder } from './stay'
import type { HotelState } from './types'

const NOW = new Date(2026, 11, 10, 11, 0).getTime()
const TODAY = todayKey(NOW)

/** A deluxe guest booked direct (quote subtotal 31,200) and now in the hotel. */
function stay() {
  const s = buildSeed(NOW)
  const h = holdBooking(
    s,
    { typeId: 'deluxe', checkIn: TODAY, checkOut: addDays(TODAY, 2), addOnIds: ['breakfast', 'pickup'], guest: { name: 'Zara Ahmed', phone: '0300 1234567', guests: 2 }, source: 'website' },
    NOW,
  )
  if (!h.ok) throw new Error(h.reason)
  confirmBooking(s, h.booking.id, 'card', NOW)
  // free the seeded 208 arrival's room so ours gets one
  const c = checkIn(s, h.booking.id, NOW)
  if (!c.ok) throw new Error(c.reason)
  const token = c.room.token!
  const deliver = (itemId: string) => {
    const o = placeOrder(s, token, [{ itemId, qty: 1 }], '', NOW)
    if (!o.ok) throw new Error(o.reason)
    advanceOrder(s, o.orders[0].id, NOW)
    advanceOrder(s, o.orders[0].id, NOW)
    return o.orders[0]
  }
  return { s, b: h.booking, room: c.room, token, deliver }
}

const open = (s: HotelState, token: string, itemId: string) => {
  const o = placeOrder(s, token, [{ itemId, qty: 1 }], '', NOW)
  if (!o.ok) throw new Error(o.reason)
  return o.orders[0]
}

describe('invoice', () => {
  it('invoice adds delivered room service', () => {
    const { s, b, token, deliver } = stay()
    expect(b.quote.subtotal).toBe(31200)
    deliver('karahi')
    open(s, token, 'chai') // not delivered yet: not on the invoice
    const inv = buildInvoiceLines(s, b.id)!
    expect(inv).toMatchObject({ subtotal: 33000, tax: 5280, total: 38280 })
    expect(inv.lines).toContainEqual({ label: 'Room service — Chicken karahi × 1', amount: 1800 })
    expect(inv.lines.at(-1)).toEqual({ label: 'Sales tax (PRA) 16%', amount: 5280 })
    expect(inv.lines.filter((l) => l.label.startsWith('Sales tax'))).toHaveLength(1)
  })
})

describe('check-out', () => {
  it('checkout blocked by open orders', () => {
    const { s, b, room, token, deliver } = stay()
    deliver('karahi')
    const chai = open(s, token, 'chai')
    expect(checkOut(s, b.id, NOW)).toEqual({ ok: false, reason: 'open-orders' })
    advanceOrder(s, chai.id, NOW)
    advanceOrder(s, chai.id, NOW)
    const seq = s.settings.invoiceSeq
    const r = checkOut(s, b.id, NOW + 1000)
    if (!r.ok) throw new Error(r.reason)
    expect(r.invoice.number).toBe(`INV-${String(seq).padStart(4, '0')}`)
    expect(r.invoice).toMatchObject({ total: 38280 + 290, paidAt: null, bookingId: b.id })
    expect(s.settings.invoiceSeq).toBe(seq + 1)
    expect(s.rooms.find((x) => x.number === room.number)).toMatchObject({ status: 'cleaning', token: null, bookingId: null })
    expect(b).toMatchObject({ status: 'checked_out', checkedOutAt: NOW + 1000, invoiceId: r.invoice.id })
    expect(s.housekeeping.some((t) => t.roomNumber === room.number && t.reason === 'checkout' && !t.doneAt)).toBe(true)
  })

  it('open free items and service calls do not block check-out', () => {
    const { s, b, token } = stay()
    const towel = open(s, token, 'towel')
    open(s, token, 'checkoutreq')
    const r = checkOut(s, b.id, NOW)
    expect(r.ok).toBe(true)
    expect(s.orders.find((o) => o.id === towel.id)!.status).toBe('delivered')
  })

  it('housekeeping makes room vacant', () => {
    const { s, b, room } = stay()
    checkOut(s, b.id, NOW)
    const task = s.housekeeping.find((t) => t.roomNumber === room.number && !t.doneAt)!
    expect(completeHousekeeping(s, task.id, NOW + 5)).toEqual({ ok: true })
    expect(s.rooms.find((x) => x.number === room.number)!.status).toBe('vacant')
    expect(task.doneAt).toBe(NOW + 5)
  })

  it('pay once', () => {
    const { s, b } = stay()
    b.payment = 'pay-at-hotel'
    const r = checkOut(s, b.id, NOW)
    if (!r.ok) throw new Error(r.reason)
    expect(payInvoice(s, r.invoice.id, 'jazzcash', NOW)).toEqual({ ok: true })
    expect(s.invoices.find((i) => i.id === r.invoice.id)).toMatchObject({ paidWith: 'jazzcash', paidAt: NOW })
    expect(payInvoice(s, r.invoice.id, 'cash', NOW)).toEqual({ ok: false, reason: 'already-paid' })
  })

  it('wrong status', () => {
    const s = buildSeed(NOW)
    const future = s.bookings.find((b) => b.status === 'confirmed')!
    expect(checkOut(s, future.id, NOW)).toEqual({ ok: false, reason: 'wrong-status' })
  })
})

describe('feedback', () => {
  it('feedback once, only after checkout', () => {
    const { s, b } = stay()
    expect(submitFeedback(s, b.code, 4, 'Nice', NOW)).toEqual({ ok: false, reason: 'not-checked-out' })
    checkOut(s, b.id, NOW)
    expect(submitFeedback(s, b.code.toLowerCase(), 2, 'Heater was slow', NOW)).toEqual({ ok: true })
    expect(s.feedback.at(-1)).toMatchObject({ bookingId: b.id, rating: 2, guestName: 'Zara Ahmed' })
    expect(submitFeedback(s, b.code, 5, 'again', NOW)).toEqual({ ok: false, reason: 'already-given' })
    expect(submitFeedback(s, 'AH-NOPE22', 5, '', NOW)).toEqual({ ok: false, reason: 'not-found' })
  })
})

describe('whatsapp', () => {
  it('normalises PK phones (re-exported)', () => {
    expect(normalisePkPhone('+92 300 1234567')).toBe('923001234567')
  })

  it('whatsapp link', () => {
    const { s, b, deliver } = stay()
    deliver('karahi')
    const r = checkOut(s, b.id, NOW)
    if (!r.ok) throw new Error(r.reason)
    const link = whatsappLink(b.guest.phone, r.invoice, s, 'https://demo.test')!
    expect(link.startsWith('https://wa.me/923001234567?text=')).toBe(true)
    const text = decodeURIComponent(link.split('text=')[1])
    expect(text).toContain(r.invoice.number)
    expect(text).toContain('Rs 38,280')
    expect(text).toContain(`https://demo.test/feedback/${b.code}`)
    expect(whatsappLink('12345', r.invoice, s, 'https://demo.test')).toBeNull()
  })
})

describe('prepaid stays are not billed twice', () => {
  it('prepaid stay is credited at check-out', () => {
    const { s, b, deliver } = stay()
    deliver('karahi')
    const r = checkOut(s, b.id, NOW)
    if (!r.ok) throw new Error(r.reason)
    expect(r.invoice).toMatchObject({ total: 38280, prepaid: 36192, paidAt: null })
    expect(amountDue(r.invoice)).toBe(2088)
  })

  it('nothing extra means the invoice is already settled', () => {
    const { s, b } = stay()
    const r = checkOut(s, b.id, NOW)
    if (!r.ok) throw new Error(r.reason)
    expect(r.invoice).toMatchObject({ total: 36192, prepaid: 36192, paidWith: 'card', paidAt: NOW })
    expect(amountDue(r.invoice)).toBe(0)
  })

  it('pay at hotel owes the whole stay', () => {
    const { s, b } = stay()
    b.payment = 'pay-at-hotel'
    const r = checkOut(s, b.id, NOW)
    if (!r.ok) throw new Error(r.reason)
    expect(r.invoice).toMatchObject({ total: 36192, prepaid: 0, paidAt: null })
    expect(amountDue(r.invoice)).toBe(36192)
  })
})

describe('tax at the booked rate', () => {
  it('invoice keeps the tax rate the guest booked at', () => {
    const { s, b } = stay()
    s.settings.taxRate = 0.2
    const inv = buildInvoiceLines(s, b.id)!
    expect(inv).toMatchObject({ subtotal: 31200, tax: 4992, total: 36192 })
    expect(inv.lines.at(-1)!.label).toBe('Sales tax (PRA) 16%')
  })

  it('cancelled orders are not billed and do not block check-out', () => {
    const { s, b, token } = stay()
    const karahi = open(s, token, 'karahi')
    cancelOrder(s, karahi.id, NOW)
    expect(buildInvoiceLines(s, b.id)!.total).toBe(36192)
    expect(checkOut(s, b.id, NOW).ok).toBe(true)
  })
})
