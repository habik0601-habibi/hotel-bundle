// Adding rooms like a real hotel does: every room has a number (204 is on
// floor 2), numbers are never reused, and a new kind of room comes with its
// price, details, room numbers and 360° tour all at once.

import type { Fail, HotelState, Room, RoomTour, RoomType, RoomTypeId } from './types'

export const MAX_RANGE = 50

const NUMBER = /^[1-9]\d{2,3}$/

/** "209, 210, 212-214" -> ['209','210','212','213','214'] (sorted, no repeats). */
export function parseRoomNumbers(text: string): { ok: true; numbers: string[] } | Fail<'invalid'> {
  const parts = text
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
  if (!parts.length) return { ok: false, reason: 'invalid' }
  const out = new Set<number>()
  for (const part of parts) {
    const range = part.split('-').map((x) => x.trim())
    if (range.length === 1) {
      if (!NUMBER.test(range[0])) return { ok: false, reason: 'invalid' }
      out.add(Number(range[0]))
    } else if (range.length === 2) {
      const [a, b] = range
      if (!NUMBER.test(a) || !NUMBER.test(b)) return { ok: false, reason: 'invalid' }
      const lo = Number(a)
      const hi = Number(b)
      if (hi < lo || hi - lo + 1 > MAX_RANGE) return { ok: false, reason: 'invalid' }
      for (let n = lo; n <= hi; n++) out.add(n)
    } else return { ok: false, reason: 'invalid' }
  }
  return { ok: true, numbers: [...out].sort((x, y) => x - y).map(String) }
}

/** 204 -> floor 2, 1204 -> floor 12. */
export const floorOf = (number: string) => Math.floor(Number(number) / 100)

type NumbersFail = Fail<'no-rooms' | 'invalid-number'> | { ok: false; reason: 'duplicate-number'; number: string }

function checkNumbers(s: HotelState, numbers: string[]): NumbersFail | null {
  if (!numbers.length) return { ok: false, reason: 'no-rooms' }
  for (const n of numbers) {
    if (!NUMBER.test(n)) return { ok: false, reason: 'invalid-number' }
    if (s.rooms.some((r) => r.number === n)) return { ok: false, reason: 'duplicate-number', number: n }
  }
  if (new Set(numbers).size !== numbers.length) return { ok: false, reason: 'duplicate-number', number: numbers.find((n, i) => numbers.indexOf(n) !== i)! }
  return null
}

/** Add physical rooms to a room type. All or nothing. */
export function addRooms(s: HotelState, typeId: RoomTypeId, numbers: string[], ready: boolean): { ok: true; rooms: Room[] } | Fail<'unknown-type'> | NumbersFail {
  if (!s.roomTypes.some((t) => t.id === typeId)) return { ok: false, reason: 'unknown-type' }
  const bad = checkNumbers(s, numbers)
  if (bad) return bad
  const rooms: Room[] = numbers.map((number) => ({ number, floor: floorOf(number), typeId, status: ready ? 'vacant' : 'maintenance', token: null, bookingId: null }))
  s.rooms.push(...rooms)
  s.rooms.sort((a, b) => Number(a.number) - Number(b.number))
  return { ok: true, rooms }
}

export interface NewRoomTypeInput {
  name: string
  nightly: number
  maxGuests: number
  bed: string
  sizeM2: number
  view: string
  features: string[]
  blurb: string
  tour: RoomTour
  thumb?: string
}

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const intIn = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi

/** A new kind of room with its rooms and tour, created in one step. All or nothing. */
export function createRoomType(
  s: HotelState,
  i: NewRoomTypeInput,
  numbers: string[],
  ready: boolean,
): { ok: true; type: RoomType; rooms: Room[] } | Fail<'invalid' | 'duplicate-name'> | NumbersFail {
  const name = i.name.trim().replace(/\s+/g, ' ')
  const id = slug(name)
  const valid =
    name.length >= 2 &&
    name.length <= 40 &&
    id.length > 0 &&
    intIn(i.nightly, 1000, 1_000_000) &&
    intIn(i.maxGuests, 1, 10) &&
    intIn(i.sizeM2, 5, 500) &&
    !!i.tour?.image
  if (!valid) return { ok: false, reason: 'invalid' }
  if (s.roomTypes.some((t) => t.id === id || slug(t.name) === id)) return { ok: false, reason: 'duplicate-name' }
  const bad = checkNumbers(s, numbers)
  if (bad) return bad

  const type: RoomType = {
    id,
    name,
    nightly: i.nightly,
    maxGuests: i.maxGuests,
    bed: i.bed.trim() || 'Double bed',
    sizeM2: i.sizeM2,
    view: i.view.trim() || 'Room view',
    features: i.features.map((f) => f.trim()).filter(Boolean),
    sceneId: id,
    blurb: i.blurb.trim(),
    thumb: i.thumb,
    tour: i.tour,
  }
  s.roomTypes.push(type)
  const added = addRooms(s, id, numbers, ready)
  if (!added.ok) throw new Error(`room add failed after checks: ${added.reason}`)
  return { ok: true, type, rooms: added.rooms }
}
