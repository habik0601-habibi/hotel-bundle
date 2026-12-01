import { describe, expect, it } from 'vitest'
import { addDays, eachNight, nightsBetween } from './dates'
import { formatPKR, quoteStay } from './pricing'
import type { HotelState } from './types'

const TODAY = '2026-12-10'

const state = {
  settings: { taxRate: 0.16, directDiscount: 0.1 },
  roomTypes: [{ id: 'deluxe', name: 'Deluxe', nightly: 14000 }],
  addOns: [
    { id: 'breakfast', name: 'Breakfast', price: 1500, unit: 'per-night', icon: '', freeWithDirect: true },
    { id: 'pickup', name: 'Islamabad airport pickup', price: 6000, unit: 'per-stay', icon: '' },
  ],
} as unknown as HotelState

const input = { typeId: 'deluxe' as const, checkIn: '2026-12-12', checkOut: '2026-12-14', addOnIds: ['breakfast', 'pickup'] }

describe('quoteStay', () => {
  it('prices a third-party style stay', () => {
    const r = quoteStay(state, { ...input, direct: false }, TODAY)
    if (!r.ok) throw new Error(r.reason)
    expect(r.quote).toMatchObject({ nights: 2, roomTotal: 28000, addOnsTotal: 9000, discount: 0, subtotal: 37000, tax: 5920, total: 42920 })
  })

  it('applies direct offer', () => {
    const r = quoteStay(state, { ...input, direct: true }, TODAY)
    if (!r.ok) throw new Error(r.reason)
    expect(r.quote).toMatchObject({ addOnsTotal: 6000, discount: 2800, subtotal: 31200, tax: 4992, total: 36192 })
    expect(r.quote.lines).toContainEqual({ label: 'Breakfast (free — book direct)', amount: 0 })
    expect(r.quote.lines).toContainEqual({ label: 'Sales tax (PRA) 16%', amount: 4992 })
  })

  it('quote rejects invalid ranges', () => {
    const bad = [
      { checkIn: '2026-12-12', checkOut: '2026-12-12' },
      { checkIn: '2026-12-14', checkOut: '2026-12-12' },
      { checkIn: '2026-12-12', checkOut: addDays('2026-12-12', 31) },
      { checkIn: '2026-12-09', checkOut: '2026-12-11' },
    ]
    for (const b of bad) expect(quoteStay(state, { ...input, ...b, direct: false }, TODAY)).toEqual({ ok: false, reason: 'invalid-dates' })
  })

  it('rejects unknown room type', () => {
    expect(quoteStay(state, { ...input, typeId: 'suite', direct: false }, TODAY)).toEqual({ ok: false, reason: 'unknown-type' })
  })
})

describe('formatting and dates', () => {
  it('formatPKR', () => {
    expect(formatPKR(42920)).toBe('Rs 42,920')
    expect(formatPKR(-2800)).toBe('-Rs 2,800')
  })

  it('counts nights across a year end', () => {
    expect(nightsBetween('2026-12-30', '2027-01-02')).toBe(3)
    const n = eachNight('2026-12-30', '2027-01-02')
    expect(n).toHaveLength(3)
    expect(n.at(-1)).toBe('2027-01-01')
  })
})
