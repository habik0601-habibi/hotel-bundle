// Check-out rules: the final invoice (stay + delivered room service + tax),
// payment, the WhatsApp message, housekeeping and feedback.

import { makeId } from '../core/ids'
import { formatDate } from './dates'
import { normalisePkPhone } from './phone'
import { formatPKR, taxLabel } from './pricing'
import type { Fail, HotelState, Invoice, PaymentMethod, QuoteLine } from './types'

export { normalisePkPhone } from './phone'

export function buildInvoiceLines(s: HotelState, bookingId: string): { lines: QuoteLine[]; subtotal: number; tax: number; total: number } | null {
  const b = s.bookings.find((x) => x.id === bookingId)
  if (!b) return null
  const lines = b.quote.lines.filter((l) => !l.label.startsWith('Sales tax'))
  for (const o of s.orders) {
    if (o.bookingId !== b.id || o.status !== 'delivered') continue
    for (const l of o.lines) if (l.price > 0) lines.push({ label: `Room service — ${l.name} × ${l.qty}`, amount: l.price * l.qty })
  }
  const subtotal = lines.reduce((t, l) => t + l.amount, 0)
  const rate = b.quote.taxRate ?? s.settings.taxRate
  const tax = Math.round(subtotal * rate)
  return { lines: [...lines, { label: taxLabel(rate), amount: tax }], subtotal, tax, total: subtotal + tax }
}

/** Orders that would change the bill if they were still delivered later. */
const isPaidOrder = (o: HotelState['orders'][number]) => o.lines.some((l) => l.price > 0) && o.department !== 'frontdesk'

export function checkOut(s: HotelState, bookingId: string, now: number): { ok: true; invoice: Invoice } | Fail<'not-found' | 'wrong-status' | 'open-orders'> {
  const b = s.bookings.find((x) => x.id === bookingId)
  if (!b) return { ok: false, reason: 'not-found' }
  if (b.status !== 'checked_in') return { ok: false, reason: 'wrong-status' }
  const open = s.orders.filter((o) => o.bookingId === b.id && (o.status === 'new' || o.status === 'on_the_way'))
  if (open.some(isPaidOrder)) return { ok: false, reason: 'open-orders' }
  // Free items and service calls still open are simply closed.
  for (const o of open) {
    o.status = 'delivered'
    o.updatedAt = now
  }

  const totals = buildInvoiceLines(s, b.id)!
  // Card / wallet bookings were paid online: credit that so the stay isn't billed twice.
  const prepaid = b.payment && b.payment !== 'pay-at-hotel' ? Math.min(b.quote.total, totals.total) : 0
  const settled = prepaid >= totals.total
  const invoice: Invoice = {
    id: makeId('inv'),
    number: `INV-${String(s.settings.invoiceSeq).padStart(4, '0')}`,
    bookingId: b.id,
    ...totals,
    prepaid,
    issuedAt: now,
    paidWith: settled ? b.payment : null,
    paidAt: settled ? now : null,
  }
  s.settings.invoiceSeq++
  s.invoices.push(invoice)

  const room = s.rooms.find((r) => r.number === b.roomNumber)
  if (room) {
    room.status = 'cleaning'
    room.token = null
    room.bookingId = null
    s.housekeeping.push({ id: makeId('hk'), roomNumber: room.number, reason: 'checkout', createdAt: now, doneAt: null })
  }
  b.status = 'checked_out'
  b.checkedOutAt = now
  b.invoiceId = invoice.id
  return { ok: true, invoice }
}

/** What the guest still has to pay at the desk. */
export const amountDue = (inv: Invoice) => Math.max(0, inv.total - (inv.prepaid ?? 0))

export function payInvoice(s: HotelState, invoiceId: string, method: PaymentMethod, now: number): { ok: true } | Fail<'not-found' | 'already-paid'> {
  const inv = s.invoices.find((i) => i.id === invoiceId)
  if (!inv) return { ok: false, reason: 'not-found' }
  if (inv.paidAt) return { ok: false, reason: 'already-paid' }
  inv.paidWith = method
  inv.paidAt = now
  return { ok: true }
}

export function completeHousekeeping(s: HotelState, taskId: string, now: number): { ok: true } | Fail<'not-found'> {
  const t = s.housekeeping.find((x) => x.id === taskId)
  if (!t) return { ok: false, reason: 'not-found' }
  t.doneAt = now
  const room = s.rooms.find((r) => r.number === t.roomNumber)
  if (room && room.status === 'cleaning') room.status = 'vacant'
  return { ok: true }
}

export function submitFeedback(
  s: HotelState,
  bookingCode: string,
  rating: 1 | 2 | 3 | 4 | 5,
  comment: string,
  now: number,
): { ok: true } | Fail<'not-found' | 'not-checked-out' | 'already-given'> {
  const b = s.bookings.find((x) => x.code === bookingCode.trim().toUpperCase())
  if (!b) return { ok: false, reason: 'not-found' }
  if (b.status !== 'checked_out') return { ok: false, reason: 'not-checked-out' }
  if (s.feedback.some((f) => f.bookingId === b.id)) return { ok: false, reason: 'already-given' }
  s.feedback.push({ id: makeId('fb'), bookingId: b.id, guestName: b.guest.name, rating, comment: comment.trim(), at: now })
  return { ok: true }
}

export function whatsappLink(phone: string, inv: Invoice, s: HotelState, origin: string): string | null {
  const to = normalisePkPhone(phone)
  if (!to) return null
  const b = s.bookings.find((x) => x.id === inv.bookingId)
  const text = [
    `${s.settings.hotelName}, Murree`,
    `Tax invoice ${inv.number}`,
    b ? `Guest: ${b.guest.name}` : null,
    b ? `Stay: ${formatDate(b.checkIn)} to ${formatDate(b.checkOut)}${b.roomNumber ? `, room ${b.roomNumber}` : ''}` : null,
    `Total: ${formatPKR(inv.total)}${inv.prepaid ? `, paid at booking ${formatPKR(inv.prepaid)}` : ''}${inv.paidWith ? ` (paid by ${inv.paidWith})` : ''}`,
    '',
    'Thank you for staying with us!',
    b ? `Tell us about your stay: ${origin}/feedback/${b.code}` : null,
  ]
    .filter((l) => l !== null)
    .join('\n')
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`
}
