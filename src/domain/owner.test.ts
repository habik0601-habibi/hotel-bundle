import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { addDays, toKey, todayKey } from './dates'
import { addOnRevenue, adjustStock, overview, salesByDay, setRoomStatus, sourceMix, tasksDoneToday, toggleShift, updatePrice, updateSettings } from './owner'

const T = new Date(2026, 11, 10, 11, 0).getTime()
const TODAY = todayKey(T)

describe('owner selectors', () => {
  const s = buildSeed(T)

  it('overview', () => {
    const o = overview(s, TODAY)
    expect(o).toMatchObject({ totalRooms: 18, occupied: 11, occupancyPct: 61, arrivalsToday: 3, departuresToday: 2, incomeToday: 0, openIssues: 1 })
    expect(o.openOrders).toBe(s.orders.filter((x) => x.status !== 'delivered').length)
  })

  it('salesByDay covers the range and adds up', () => {
    const from = addDays(TODAY, -30)
    const days = salesByDay(s, from, 30)
    expect(days).toHaveLength(30)
    expect(days[0].date).toBe(from)
    const expected = s.invoices.filter((i) => i.paidAt && toKey(new Date(i.paidAt)) >= from && toKey(new Date(i.paidAt)) < TODAY).reduce((t, i) => t + i.total, 0)
    expect(days.reduce((t, d) => t + d.total, 0)).toBe(expected)
    expect(expected).toBeGreaterThan(0)
  })

  it('source mix counts non-cancelled bookings by channel', () => {
    const mix = sourceMix(s, addDays(TODAY, -45), 60)
    expect(mix.website + mix['third-party'] + mix.desk).toBe(
      s.bookings.filter((b) => b.status !== 'cancelled' && toKey(new Date(b.createdAt)) >= addDays(TODAY, -45) && toKey(new Date(b.createdAt)) < addDays(TODAY, 15)).length,
    )
    expect(mix.website).toBeGreaterThan(0)
  })

  it('add-on revenue lists paid extras', () => {
    const rev = addOnRevenue(s, addDays(TODAY, -30), 30)
    expect(rev.find((r) => r.addOnId === 'pickup')!.total % 6000).toBe(0)
    expect(rev.every((r) => r.total >= 0)).toBe(true)
  })

  it('room status changes', () => {
    const t = buildSeed(T)
    expect(setRoomStatus(t, '101', 'maintenance')).toEqual({ ok: false, reason: 'occupied' })
    expect(setRoomStatus(t, '105', 'maintenance')).toEqual({ ok: true })
    expect(t.rooms.find((r) => r.number === '105')!.status).toBe('maintenance')
    expect(setRoomStatus(t, '999', 'vacant')).toEqual({ ok: false, reason: 'not-found' })
  })
})

describe('owner actions', () => {
  it('adjustStock never goes negative', () => {
    const s = buildSeed(T)
    const q = s.stock.find((x) => x.id === 'towels')!.qty
    expect(adjustStock(s, 'towels', 10)).toEqual({ ok: true })
    expect(s.stock.find((x) => x.id === 'towels')!.qty).toBe(q + 10)
    expect(adjustStock(s, 'towels', -(q + 11))).toEqual({ ok: false, reason: 'negative' })
    expect(adjustStock(s, 'nope', 1)).toEqual({ ok: false, reason: 'not-found' })
  })

  it('updateSettings validates rates', () => {
    const s = buildSeed(T)
    expect(updateSettings(s, { taxRate: 0.9 })).toEqual({ ok: false, reason: 'invalid' })
    expect(updateSettings(s, { directDiscount: -0.1 })).toEqual({ ok: false, reason: 'invalid' })
    expect(updateSettings(s, { taxRate: 0.13, wifiPassword: 'snow2026', promoCodes: ['direct10', ' winter '] })).toEqual({ ok: true })
    expect(s.settings).toMatchObject({ taxRate: 0.13, wifiPassword: 'snow2026', promoCodes: ['DIRECT10', 'WINTER'] })
  })

  it('updatePrice accepts whole rupees only', () => {
    const s = buildSeed(T)
    expect(updatePrice(s, 'room', 'deluxe', -1)).toEqual({ ok: false, reason: 'invalid' })
    expect(updatePrice(s, 'room', 'deluxe', 1.5)).toEqual({ ok: false, reason: 'invalid' })
    expect(updatePrice(s, 'room', 'deluxe', 15000)).toEqual({ ok: true })
    expect(s.roomTypes.find((x) => x.id === 'deluxe')!.nightly).toBe(15000)
    expect(updatePrice(s, 'addon', 'breakfast', 1800)).toEqual({ ok: true })
    expect(updatePrice(s, 'menu', 'chai', 300)).toEqual({ ok: true })
    expect(updatePrice(s, 'menu', 'nope', 300)).toEqual({ ok: false, reason: 'not-found' })
  })

  it('toggleShift and tasks done today', () => {
    const s = buildSeed(T)
    expect(toggleShift(s, 'st_bilal')).toEqual({ ok: true })
    expect(s.staff.find((x) => x.id === 'st_bilal')!.onShift).toBe(true)
    expect(toggleShift(s, 'nope')).toEqual({ ok: false, reason: 'not-found' })
    expect(tasksDoneToday(s, 'st_usman', TODAY)).toBe(1)
  })
})
