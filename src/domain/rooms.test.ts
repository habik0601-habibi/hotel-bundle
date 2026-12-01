import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { availableCount } from './availability'
import { todayKey } from './dates'
import { quoteStay } from './pricing'
import { addRooms, createRoomType, floorOf, parseRoomNumbers, type NewRoomTypeInput } from './rooms'

const NOW = new Date(2026, 11, 10, 11, 0).getTime()
const TODAY = todayKey(NOW)

const TOUR = { image: 'idb:pano:test', yaw: 0, hotspots: [{ id: 'h1', label: 'Book this room', detail: '', u: 0.5, v: 0.5, book: true }] }
const input = (p: Partial<NewRoomTypeInput> = {}): NewRoomTypeInput => ({
  name: 'Mountain View Suite',
  nightly: 18000,
  maxGuests: 4,
  bed: 'King bed + sofa bed',
  sizeM2: 40,
  view: 'Valley view',
  features: ['Balcony', 'Heater'],
  blurb: 'A big suite on the top floor.',
  tour: TOUR,
  ...p,
})

describe('room numbers', () => {
  it('parses lists and ranges', () => {
    expect(parseRoomNumbers('209, 210')).toEqual({ ok: true, numbers: ['209', '210'] })
    expect(parseRoomNumbers(' 211-214 ')).toEqual({ ok: true, numbers: ['211', '212', '213', '214'] })
    expect(parseRoomNumbers('305, 301 - 302, 305')).toEqual({ ok: true, numbers: ['301', '302', '305'] })
    expect(parseRoomNumbers('1201')).toEqual({ ok: true, numbers: ['1201'] })
  })

  it('rejects bad input', () => {
    for (const bad of ['', 'abc', '20', '0209', '12345', '300-290', '100-160', '2a9']) expect(parseRoomNumbers(bad)).toEqual({ ok: false, reason: 'invalid' })
  })

  it('floor comes from the number', () => {
    expect(floorOf('204')).toBe(2)
    expect(floorOf('1204')).toBe(12)
  })
})

describe('adding rooms to an existing type', () => {
  it('adds ready rooms that guests can book', () => {
    const s = buildSeed(NOW)
    const before = availableCount(s, 'deluxe', TODAY, NOW)
    const r = addRooms(s, 'deluxe', ['209', '210'], true)
    if (!r.ok) throw new Error(r.reason)
    expect(r.rooms.map((x) => [x.number, x.floor, x.status, x.typeId])).toEqual([
      ['209', 2, 'vacant', 'deluxe'],
      ['210', 2, 'vacant', 'deluxe'],
    ])
    expect(availableCount(s, 'deluxe', TODAY, NOW)).toBe(before + 2)
  })

  it('rooms that are not ready start in maintenance', () => {
    const s = buildSeed(NOW)
    const r = addRooms(s, 'deluxe', ['209'], false)
    expect(r.ok && r.rooms[0].status).toBe('maintenance')
  })

  it('refuses a number that already exists and adds nothing', () => {
    const s = buildSeed(NOW)
    const count = s.rooms.length
    expect(addRooms(s, 'deluxe', ['209', '204'], true)).toEqual({ ok: false, reason: 'duplicate-number', number: '204' })
    expect(s.rooms.length).toBe(count)
  })

  it('refuses an unknown type or an empty list', () => {
    const s = buildSeed(NOW)
    expect(addRooms(s, 'penthouse', ['901'], true)).toEqual({ ok: false, reason: 'unknown-type' })
    expect(addRooms(s, 'deluxe', [], true)).toEqual({ ok: false, reason: 'no-rooms' })
  })
})

describe('creating a new room type', () => {
  it('creates the type with its rooms, bookable at its own price', () => {
    const s = buildSeed(NOW)
    const r = createRoomType(s, input(), ['401', '402'], true)
    if (!r.ok) throw new Error(r.reason)
    expect(r.type).toMatchObject({ id: 'mountain-view-suite', sceneId: 'mountain-view-suite', nightly: 18000, tour: TOUR })
    expect(s.rooms.filter((x) => x.typeId === 'mountain-view-suite').map((x) => [x.number, x.floor])).toEqual([
      ['401', 4],
      ['402', 4],
    ])
    expect(availableCount(s, 'mountain-view-suite', TODAY, NOW)).toBe(2)
    const q = quoteStay(s, { typeId: 'mountain-view-suite', checkIn: TODAY, checkOut: '2026-12-12', addOnIds: [], direct: false }, TODAY)
    expect(q.ok && q.quote.roomTotal).toBe(36000)
  })

  it('validates the details', () => {
    const s = buildSeed(NOW)
    for (const bad of [{ name: ' ' }, { nightly: 0 }, { nightly: 1500.5 }, { maxGuests: 0 }, { maxGuests: 11 }, { sizeM2: 2 }, { tour: { ...TOUR, image: '' } }]) {
      expect(createRoomType(s, input(bad), ['401'], true)).toEqual({ ok: false, reason: 'invalid' })
    }
    expect(createRoomType(s, input({ name: 'deluxe room' }), ['401'], true)).toEqual({ ok: false, reason: 'duplicate-name' })
  })

  it('is all-or-nothing when a room number is taken', () => {
    const s = buildSeed(NOW)
    const types = s.roomTypes.length
    expect(createRoomType(s, input(), ['401', '301'], true)).toEqual({ ok: false, reason: 'duplicate-number', number: '301' })
    expect(s.roomTypes.length).toBe(types)
    expect(s.rooms.some((x) => x.number === '401')).toBe(false)
  })

  it('treats names that differ only in spaces or punctuation as the same', () => {
    const s = buildSeed(NOW)
    expect(createRoomType(s, input({ name: 'Garden Room' }), ['501'], true).ok).toBe(true)
    expect(createRoomType(s, input({ name: 'Garden  Room!' }), ['502'], true)).toEqual({ ok: false, reason: 'duplicate-name' })
  })
})
