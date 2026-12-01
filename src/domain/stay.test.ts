import { describe, expect, it } from 'vitest'
import { memoryKV, memoryLock } from '../core/infra'
import { Store } from '../core/store'
import { buildSeed } from '../data/seed'
import { addDays, todayKey } from './dates'
import {
  advanceOrder,
  cancelOrder,
  checkIn,
  createWalkIn,
  deskCheckIn,
  walkInAndCheckIn,
  placeOrder,
  reportIssue,
  resolveIssue,
  roomByToken,
  submitPrecheckin,
  suggestRoom,
} from './stay'
import type { HotelState } from './types'

const NOW = new Date(2026, 11, 10, 11, 0).getTime()
const TODAY = todayKey(NOW)
const arrival = (s: HotelState, typeId: string) => s.bookings.find((b) => b.status === 'confirmed' && b.checkIn === TODAY && b.typeId === typeId)!
const tokenOf = (s: HotelState, n: string) => s.rooms.find((r) => r.number === n)!.token!

const ID = { coGuests: [], idNumber: '35202-7654321-3', idKind: 'cnic' as const, idImageKey: null, arrivalTime: '16:00' }

describe('pre-arrival check-in', () => {
  it('precheckin requires id', () => {
    const s = buildSeed(NOW)
    const b = arrival(s, 'standard')
    expect(submitPrecheckin(s, b.id, { ...ID, idNumber: '  ' }, NOW)).toEqual({ ok: false, reason: 'missing-id' })
    expect(submitPrecheckin(s, b.id, ID, NOW)).toEqual({ ok: true })
    expect(b.precheckin).toMatchObject({ idNumber: '35202-7654321-3', at: NOW })
    expect(submitPrecheckin(s, 'nope', ID, NOW)).toEqual({ ok: false, reason: 'not-found' })
  })
})

describe('check-in', () => {
  it('one-tap check-in assigns clean room', () => {
    const s = buildSeed(NOW)
    const b = arrival(s, 'deluxe')
    expect(suggestRoom(s, 'deluxe')?.number).toBe('208')
    const r = checkIn(s, b.id, NOW)
    if (!r.ok) throw new Error(r.reason)
    expect(r.room).toMatchObject({ number: '208', status: 'occupied', bookingId: b.id })
    expect(r.room.token).toMatch(/^[a-z2-9]{10}$/)
    expect(b).toMatchObject({ status: 'checked_in', roomNumber: '208', checkedInAt: NOW })
    expect(roomByToken(s, r.room.token!)?.booking.id).toBe(b.id)
  })

  it('check-in refuses before arrival day', () => {
    const s = buildSeed(NOW)
    const future = s.bookings.find((b) => b.status === 'confirmed' && b.checkIn > TODAY)!
    expect(checkIn(s, future.id, NOW)).toEqual({ ok: false, reason: 'not-arrival-day' })
  })

  it('no clean room', () => {
    const s = buildSeed(NOW)
    s.rooms.find((r) => r.number === '304')!.status = 'cleaning'
    expect(checkIn(s, arrival(s, 'suite').id, NOW)).toEqual({ ok: false, reason: 'no-clean-room' })
  })

  it('refuses a chosen room that is taken or the wrong type', () => {
    const s = buildSeed(NOW)
    const b = arrival(s, 'deluxe')
    expect(checkIn(s, b.id, NOW, '203')).toEqual({ ok: false, reason: 'room-unavailable' })
    expect(checkIn(s, b.id, NOW, '105')).toEqual({ ok: false, reason: 'room-unavailable' })
  })

  it('walk-in creates a desk booking that can check in', () => {
    const s = buildSeed(NOW)
    const w = createWalkIn(
      s,
      { typeId: 'standard', checkIn: TODAY, checkOut: addDays(TODAY, 1), addOnIds: [], guest: { name: 'Walk In', phone: '03001234567', guests: 1 }, source: 'desk' },
      'cash',
      NOW,
    )
    if (!w.ok) throw new Error(w.reason)
    expect(w.booking).toMatchObject({ status: 'confirmed', source: 'desk', payment: 'cash', direct: false })
    expect(checkIn(s, w.booking.id, NOW).ok).toBe(true)
  })
})

describe('room orders', () => {
  it('orders split by department and decrement stock', () => {
    const s = buildSeed(NOW)
    const towels = s.stock.find((x) => x.id === 'towels')!.qty
    const r = placeOrder(s, tokenOf(s, '101'), [{ itemId: 'towel', qty: 1 }, { itemId: 'chai', qty: 2 }], 'no sugar', NOW)
    if (!r.ok) throw new Error(r.reason)
    expect(r.orders.map((o) => o.department).sort()).toEqual(['housekeeping', 'kitchen'])
    expect(r.orders.every((o) => o.status === 'new' && o.roomNumber === '101')).toBe(true)
    expect(s.stock.find((x) => x.id === 'towels')!.qty).toBe(towels - 1)
    expect(placeOrder(s, tokenOf(s, '101'), [], '', NOW)).toEqual({ ok: false, reason: 'empty' })
    expect(placeOrder(s, tokenOf(s, '101'), [{ itemId: 'caviar', qty: 1 }], '', NOW)).toEqual({ ok: false, reason: 'unknown-item' })
  })

  it('last stock unit race', async () => {
    const seed = () => {
      const s = buildSeed(NOW)
      s.stock.find((x) => x.id === 'water')!.qty = 1
      return s
    }
    const opts = { kv: memoryKV(), lock: memoryLock(), key: 'hb:t', version: 1, seed }
    const a = new Store<HotelState>(opts)
    const b = new Store<HotelState>(opts)
    const t101 = tokenOf(a.get(), '101')
    const t203 = tokenOf(a.get(), '203')
    const res = await Promise.all([
      a.transact((d) => placeOrder(d, t101, [{ itemId: 'water', qty: 1 }], '', NOW)),
      b.transact((d) => placeOrder(d, t203, [{ itemId: 'water', qty: 1 }], '', NOW)),
    ])
    expect(res.filter((r) => r.ok)).toHaveLength(1)
    expect(res.find((r) => !r.ok)).toEqual({ ok: false, reason: 'out-of-stock' })
    expect(new Store<HotelState>(opts).get().stock.find((x) => x.id === 'water')!.qty).toBe(0)
  })

  it('orders refused for stale token', () => {
    const s = buildSeed(NOW)
    const old = tokenOf(s, '101')
    const room = s.rooms.find((r) => r.number === '101')!
    room.token = null
    room.status = 'cleaning'
    expect(placeOrder(s, old, [{ itemId: 'chai', qty: 1 }], '', NOW)).toEqual({ ok: false, reason: 'stale-token' })
    expect(placeOrder(s, 'zzzzzzzzzz', [{ itemId: 'chai', qty: 1 }], '', NOW)).toEqual({ ok: false, reason: 'stale-token' })
    expect(roomByToken(s, old)).toBeNull()
  })

  it('advance order', () => {
    const s = buildSeed(NOW)
    const r = placeOrder(s, tokenOf(s, '101'), [{ itemId: 'chai', qty: 1 }], '', NOW)
    if (!r.ok) throw new Error(r.reason)
    const id = r.orders[0].id
    expect(advanceOrder(s, id, NOW + 1)).toMatchObject({ ok: true, order: { status: 'on_the_way', updatedAt: NOW + 1 } })
    expect(advanceOrder(s, id, NOW + 2)).toMatchObject({ ok: true, order: { status: 'delivered' } })
    expect(advanceOrder(s, id, NOW + 3)).toEqual({ ok: false, reason: 'already-delivered' })
  })
})

describe('issues', () => {
  it('report and resolve', () => {
    const s = buildSeed(NOW)
    expect(reportIssue(s, tokenOf(s, '101'), '   ', NOW)).toEqual({ ok: false, reason: 'empty' })
    const r = reportIssue(s, tokenOf(s, '101'), 'Shower is cold', NOW)
    if (!r.ok) throw new Error(r.reason)
    expect(r.issue).toMatchObject({ roomNumber: '101', resolvedAt: null })
    expect(resolveIssue(s, r.issue.id, NOW + 5)).toEqual({ ok: true })
    expect(s.issues.find((i) => i.id === r.issue.id)!.resolvedAt).toBe(NOW + 5)
  })
})

describe('desk check-in is all-or-nothing', () => {
  it('walk-in with no clean room saves nothing', () => {
    const s = buildSeed(NOW)
    for (const r of s.rooms) if (r.typeId === 'standard' && r.status === 'vacant') r.status = 'cleaning'
    const before = s.bookings.length
    const r = walkInAndCheckIn(
      s,
      { typeId: 'standard', checkIn: TODAY, checkOut: addDays(TODAY, 1), addOnIds: [], guest: { name: 'Walk In', phone: '03001234567', guests: 1 }, source: 'desk' },
      'cash',
      NOW,
    )
    expect(r).toEqual({ ok: false, reason: 'no-clean-room' })
    expect(s.bookings.length).toBe(before)
  })

  it('walk-in books and checks in when a room is clean', () => {
    const s = buildSeed(NOW)
    const r = walkInAndCheckIn(
      s,
      { typeId: 'standard', checkIn: TODAY, checkOut: addDays(TODAY, 1), addOnIds: [], guest: { name: 'Walk In', phone: '03001234567', guests: 1 }, source: 'desk' },
      'cash',
      NOW,
    )
    if (!r.ok) throw new Error(r.reason)
    expect(r.room.status).toBe('occupied')
    expect(s.bookings.find((b) => b.id === r.room.bookingId)!.status).toBe('checked_in')
  })

  it('desk check-in records the ID only if check-in succeeds', () => {
    const s = buildSeed(NOW)
    const b = arrival(s, 'suite')
    s.rooms.find((r) => r.number === '304')!.status = 'cleaning'
    expect(deskCheckIn(s, b.id, NOW, undefined, '35202-1111111-1')).toEqual({ ok: false, reason: 'no-clean-room' })
    expect(b.precheckin).toBeNull()
    expect(deskCheckIn(s, arrival(s, 'standard').id, NOW, undefined, '  ')).toEqual({ ok: false, reason: 'missing-id' })
    s.rooms.find((r) => r.number === '304')!.status = 'vacant'
    const ok = deskCheckIn(s, b.id, NOW, undefined, '35202-1111111-1')
    expect(ok.ok).toBe(true)
    expect(b.precheckin?.idNumber).toBe('35202-1111111-1')
  })
})

describe('order safety', () => {
  it('two staff clicking Start at once only moves the order one step', () => {
    const s = buildSeed(NOW)
    const r = placeOrder(s, tokenOf(s, '101'), [{ itemId: 'chai', qty: 1 }], '', NOW)
    if (!r.ok) throw new Error(r.reason)
    const id = r.orders[0].id
    expect(advanceOrder(s, id, NOW, 'new').ok).toBe(true)
    expect(advanceOrder(s, id, NOW, 'new')).toEqual({ ok: false, reason: 'moved-on' })
    expect(s.orders.find((o) => o.id === id)!.status).toBe('on_the_way')
  })

  it('cancelling an order returns stock, keeps it off the bill and unblocks check-out', () => {
    const s = buildSeed(NOW)
    const water = s.stock.find((x) => x.id === 'water')!.qty
    const r = placeOrder(s, tokenOf(s, '101'), [{ itemId: 'water', qty: 2 }, { itemId: 'karahi', qty: 1 }], '', NOW)
    if (!r.ok) throw new Error(r.reason)
    for (const o of r.orders) expect(cancelOrder(s, o.id, NOW)).toEqual({ ok: true })
    expect(s.stock.find((x) => x.id === 'water')!.qty).toBe(water)
    expect(r.orders.every((o) => s.orders.find((x) => x.id === o.id)!.status === 'cancelled')).toBe(true)
    expect(advanceOrder(s, r.orders[0].id, NOW)).toEqual({ ok: false, reason: 'cancelled' })
    expect(cancelOrder(s, r.orders[0].id, NOW)).toEqual({ ok: false, reason: 'not-open' })
  })
})
