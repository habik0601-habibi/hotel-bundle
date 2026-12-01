import { nightsBetween } from './dates'
import type { DateKey, Fail, HotelState, Quote, QuoteLine, RoomTypeId } from './types'

export interface QuoteInput {
  typeId: RoomTypeId
  checkIn: DateKey
  checkOut: DateKey
  addOnIds: string[]
  direct: boolean
}

export const MAX_NIGHTS = 30

export const taxLabel = (rate: number) => `Sales tax (PRA) ${Math.round(rate * 100)}%`

export function formatPKR(n: number): string {
  const s = `Rs ${Math.abs(Math.round(n)).toLocaleString('en-US')}`
  return n < 0 ? `-${s}` : s
}

export function quoteStay(
  s: HotelState,
  q: QuoteInput,
  today: DateKey,
): { ok: true; quote: Quote } | Fail<'invalid-dates' | 'unknown-type'> {
  const type = s.roomTypes.find((t) => t.id === q.typeId)
  if (!type) return { ok: false, reason: 'unknown-type' }
  const nights = nightsBetween(q.checkIn, q.checkOut)
  if (nights < 1 || nights > MAX_NIGHTS || q.checkIn < today) return { ok: false, reason: 'invalid-dates' }

  const lines: QuoteLine[] = []
  const roomTotal = type.nightly * nights
  lines.push({ label: `${type.name} × ${nights} night${nights > 1 ? 's' : ''}`, amount: roomTotal })

  let addOnsTotal = 0
  for (const id of q.addOnIds) {
    const a = s.addOns.find((x) => x.id === id)
    if (!a) continue
    if (q.direct && a.freeWithDirect) {
      lines.push({ label: `${a.name} (free — book direct)`, amount: 0 })
      continue
    }
    const amount = a.price * (a.unit === 'per-night' ? nights : 1)
    addOnsTotal += amount
    lines.push({ label: a.unit === 'per-night' ? `${a.name} × ${nights}` : a.name, amount })
  }

  const discount = q.direct ? Math.round(roomTotal * s.settings.directDiscount) : 0
  if (discount) lines.push({ label: `Book-direct discount ${Math.round(s.settings.directDiscount * 100)}%`, amount: -discount })

  const subtotal = roomTotal + addOnsTotal - discount
  const tax = Math.round(subtotal * s.settings.taxRate)
  lines.push({ label: taxLabel(s.settings.taxRate), amount: tax })

  return { ok: true, quote: { nights, roomTotal, addOnsTotal, discount, subtotal, tax, total: subtotal + tax, lines, taxRate: s.settings.taxRate } }
}
