import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { addDays, toKey, todayKey } from './dates'
import { addOnRevenue, overview, salesByDay, setRoomStatus, sourceMix } from './owner'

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
