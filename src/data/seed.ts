// Demo data for Aurora Heights Hotel, Murree (fictional). Deterministic for a
// given `now`, so the demo looks the same after every reset, with ~30 days of
// history so the owner's charts have something to show.

import { canBook } from '../domain/availability'
import { addDays, todayKey } from '../domain/dates'
import { quoteStay, taxLabel } from '../domain/pricing'
import type {
  AddOn,
  Booking,
  BookingSource,
  DateKey,
  Feedback,
  HotelState,
  Invoice,
  Issue,
  MenuItem,
  Order,
  PaymentMethod,
  QuoteLine,
  Room,
  RoomType,
  RoomTypeId,
  StaffMember,
  StockItem,
} from '../domain/types'
import { makeCode, makeId, makeToken, mulberry32 } from '../core/ids'

const HOUR = 3_600_000
const DAY = 24 * HOUR

export const ROOM_TYPES: RoomType[] = [
  {
    id: 'standard',
    name: 'Standard Room',
    nightly: 9000,
    maxGuests: 2,
    bed: 'Queen bed',
    sizeM2: 22,
    view: 'Pine forest view',
    features: ['Free WiFi', 'Room heater', 'Smart TV', 'Hot shower', 'Tea & coffee'],
    sceneId: 'standard',
    blurb: 'A warm, quiet room under the pines — everything you need after a day on Mall Road.',
  },
  {
    id: 'deluxe',
    name: 'Deluxe Room',
    nightly: 14000,
    maxGuests: 3,
    bed: 'King bed',
    sizeM2: 32,
    view: 'Mountain view balcony',
    features: ['Private balcony', 'King bed', 'Sofa corner', 'Smart TV', 'Room heater', 'Free WiFi'],
    sceneId: 'deluxe',
    blurb: 'Wake up to the hills from your own balcony. Our most-booked room.',
  },
  {
    id: 'suite',
    name: 'Family Suite',
    nightly: 22000,
    maxGuests: 5,
    bed: 'King bed + twin beds',
    sizeM2: 48,
    view: 'Panoramic valley view',
    features: ['Two sleeping areas', 'Fireplace', 'Sitting lounge', 'Two Smart TVs', 'Bathtub', 'Free WiFi'],
    sceneId: 'suite',
    blurb: 'Room for the whole family, with a fireplace for cold Murree nights.',
  },
]

export const ADD_ONS: AddOn[] = [
  { id: 'breakfast', name: 'Breakfast', price: 1500, unit: 'per-night', icon: 'coffee', freeWithDirect: true },
  { id: 'pickup', name: 'Islamabad airport pickup', price: 6000, unit: 'per-stay', icon: 'car' },
  { id: 'latecheckout', name: 'Late checkout (2 pm)', price: 2500, unit: 'per-stay', icon: 'clock', freeWithDirect: true },
  { id: 'bonfire', name: 'Bonfire night', price: 3000, unit: 'per-stay', icon: 'flame' },
  { id: 'spa', name: 'Spa & pool pass', price: 4000, unit: 'per-stay', icon: 'waves' },
  { id: 'extrabed', name: 'Extra bed', price: 2000, unit: 'per-night', icon: 'bed' },
]

export const MENU: MenuItem[] = [
  { id: 'towel', name: 'Fresh towel', price: 0, department: 'housekeeping', category: 'free', stockId: 'towels' },
  { id: 'water', name: 'Water bottle', price: 0, department: 'housekeeping', category: 'free', stockId: 'water' },
  { id: 'toiletries', name: 'Toiletries kit', price: 0, department: 'housekeeping', category: 'free', stockId: 'toiletries' },
  { id: 'blanket', name: 'Extra blanket', price: 0, department: 'housekeeping', category: 'free', stockId: 'blankets' },
  { id: 'iron', name: 'Iron & board', price: 0, department: 'housekeeping', category: 'free' },
  { id: 'karahi', name: 'Chicken karahi', price: 1800, department: 'kitchen', category: 'food' },
  { id: 'daal', name: 'Daal tadka', price: 700, department: 'kitchen', category: 'food' },
  { id: 'paratha', name: 'Paratha', price: 150, department: 'kitchen', category: 'food' },
  { id: 'sandwich', name: 'Club sandwich', price: 900, department: 'kitchen', category: 'food' },
  { id: 'fries', name: 'Fries', price: 450, department: 'kitchen', category: 'food' },
  { id: 'chai', name: 'Doodh patti chai', price: 250, department: 'kitchen', category: 'drinks' },
  { id: 'coffee', name: 'Coffee', price: 400, department: 'kitchen', category: 'drinks' },
  { id: 'softdrink', name: 'Soft drink', price: 200, department: 'kitchen', category: 'drinks' },
  { id: 'callstaff', name: 'Call staff', price: 0, department: 'frontdesk', category: 'service' },
  { id: 'checkoutreq', name: 'Check-out requested', price: 0, department: 'frontdesk', category: 'service' },
]

const STOCK: StockItem[] = [
  { id: 'towels', name: 'Towels', qty: 60, lowAt: 15, unit: 'pcs' },
  { id: 'water', name: 'Water bottles', qty: 120, lowAt: 30, unit: 'bottles' },
  { id: 'toiletries', name: 'Toiletries kits', qty: 40, lowAt: 10, unit: 'kits' },
  { id: 'blankets', name: 'Blankets', qty: 25, lowAt: 6, unit: 'pcs' },
]

const STAFF: StaffMember[] = [
  { id: 'st_ayesha', name: 'Ayesha Khan', role: 'reception', onShift: true },
  { id: 'st_bilal', name: 'Bilal Ahmed', role: 'reception', onShift: false },
  { id: 'st_usman', name: 'Usman Tariq', role: 'kitchen', onShift: true },
  { id: 'st_nadia', name: 'Nadia Hussain', role: 'kitchen', onShift: true },
  { id: 'st_imran', name: 'Imran Ali', role: 'housekeeping', onShift: true },
  { id: 'st_sana', name: 'Sana Malik', role: 'housekeeping', onShift: true },
  { id: 'st_kamran', name: 'Kamran Shah', role: 'maintenance', onShift: true },
  { id: 'st_farah', name: 'Farah Qureshi', role: 'manager', onShift: true },
]

const FIRST = ['Ali', 'Hamza', 'Zainab', 'Fatima', 'Ahmed', 'Hira', 'Saad', 'Mariam', 'Omar', 'Amna', 'Bilal', 'Sara', 'Asad', 'Iqra', 'Rehan', 'Noor', 'Faisal', 'Maham']
const LAST = ['Raza', 'Siddiqui', 'Chaudhry', 'Butt', 'Malik', 'Awan', 'Javed', 'Haider', 'Sheikh', 'Mirza', 'Abbasi', 'Rana']

const COMMENTS: [Feedback['rating'], string][] = [
  [5, 'Beautiful view from the balcony and very helpful staff.'],
  [5, 'Room QR made ordering chai so easy. Loved the stay!'],
  [4, 'Clean room, great breakfast. Parking was a bit tight.'],
  [5, 'Check-in took one minute because we uploaded our CNIC before arriving.'],
  [4, 'Cosy suite with a fireplace — kids loved it.'],
  [3, 'Good location but the hot water took a while in the morning.'],
  [5, 'Bonfire night was the highlight of our trip.'],
  [4, 'Friendly reception, quick room service.'],
  [5, 'Booked direct and got free breakfast. Will come again.'],
  [5, 'Spotless rooms and a peaceful atmosphere.'],
  [4, 'Nice stay, the WiFi was fast enough for work.'],
  [3, 'Room was nice but the corridor was noisy at night.'],
  [5, 'Staff arranged our airport pickup perfectly.'],
  [4, 'Great value for Murree in December.'],
]

/** Rough invoice for seeded stays (the real rules live in domain/checkout). */
function invoiceLines(quoteLines: QuoteLine[], extras: QuoteLine[], taxRate: number) {
  const base = quoteLines.filter((l) => !l.label.startsWith('Sales tax'))
  const lines = [...base, ...extras]
  const subtotal = lines.reduce((t, l) => t + l.amount, 0)
  const tax = Math.round(subtotal * taxRate)
  return { lines: [...lines, { label: taxLabel(taxRate), amount: tax }], subtotal, tax, total: subtotal + tax }
}

export function buildSeed(now: number): HotelState {
  const r = mulberry32(42)
  const pickOne = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)]
  const today = todayKey(now)
  const at = (k: DateKey, hour: number) => {
    const [y, m, d] = k.split('-').map(Number)
    return new Date(y, m - 1, d, hour, Math.floor(r() * 60)).getTime()
  }
  const phone = () => `+92 3${Math.floor(r() * 5)}${Math.floor(r() * 10)} ${String(Math.floor(r() * 9_000_000) + 1_000_000)}`
  const guestName = () => `${pickOne(FIRST)} ${pickOne(LAST)}`

  const s: HotelState = {
    settings: {
      hotelName: 'Aurora Heights Hotel',
      taxRate: 0.16,
      directDiscount: 0.1,
      wifiName: 'AuroraHeights_Guest',
      wifiPassword: 'murree2026',
      googleReviewUrl: 'https://www.google.com/search?q=Aurora+Heights+Hotel+Murree',
      promoCodes: ['DIRECT10'],
      invoiceSeq: 1,
      ownerPhone: '923001112233',
    },
    roomTypes: structuredClone(ROOM_TYPES),
    rooms: [],
    addOns: structuredClone(ADD_ONS),
    menu: structuredClone(MENU),
    stock: structuredClone(STOCK),
    staff: structuredClone(STAFF),
    bookings: [],
    orders: [],
    housekeeping: [],
    invoices: [],
    feedback: [],
    issues: [],
  }

  const typeOf = (n: number): RoomTypeId => (n >= 301 ? 'suite' : n >= 203 ? 'deluxe' : 'standard')
  for (const n of [101, 102, 103, 104, 105, 106, 201, 202, 203, 204, 205, 206, 207, 208, 301, 302, 303, 304]) {
    s.rooms.push({ number: String(n), floor: Math.floor(n / 100), typeId: typeOf(n), status: 'vacant', token: null, bookingId: null } satisfies Room)
  }
  const roomNo = (n: string) => s.rooms.find((x) => x.number === n)!

  const makeBooking = (p: {
    typeId: RoomTypeId
    checkIn: DateKey
    checkOut: DateKey
    source: BookingSource
    addOnIds: string[]
    status: Booking['status']
  }): Booking => {
    const direct = p.source === 'website'
    const q = quoteStay(s, { typeId: p.typeId, checkIn: p.checkIn, checkOut: p.checkOut, addOnIds: p.addOnIds, direct }, p.checkIn)
    if (!q.ok) throw new Error(`seed quote failed: ${q.reason}`)
    const maxGuests = s.roomTypes.find((t) => t.id === p.typeId)!.maxGuests
    const pay: PaymentMethod = p.source === 'third-party' ? 'card' : pickOne(['card', 'jazzcash', 'easypaisa', 'cash'] as PaymentMethod[])
    return {
      id: makeId('bk', r),
      code: makeCode('AH', r),
      typeId: p.typeId,
      checkIn: p.checkIn,
      checkOut: p.checkOut,
      guest: { name: guestName(), phone: phone(), guests: 1 + Math.floor(r() * maxGuests) },
      addOnIds: p.addOnIds,
      source: p.source,
      direct,
      promo: null,
      status: p.status,
      holdExpiresAt: null,
      createdAt: at(addDays(p.checkIn, -(2 + Math.floor(r() * 12))), 10 + Math.floor(r() * 10)),
      quote: q.quote,
      payment: pay,
      precheckin: null,
      roomNumber: null,
      checkedInAt: null,
      checkedOutAt: null,
      invoiceId: null,
    }
  }
  const randomAddOns = () => ADD_ONS.filter((a) => r() < (a.id === 'breakfast' ? 0.6 : 0.18)).map((a) => a.id)
  const randomSource = (): BookingSource => {
    const x = r()
    return x < 0.45 ? 'website' : x < 0.85 ? 'third-party' : 'desk'
  }
  const randomType = (): RoomTypeId => {
    const x = r()
    return x < 0.45 ? 'standard' : x < 0.8 ? 'deluxe' : 'suite'
  }

  // --- 30 days of past stays, each with a paid invoice -----------------
  const foodItems = MENU.filter((m) => m.price > 0)
  for (let d = -30; d <= -1; d++) {
    const checkOut = addDays(today, d)
    const leaving = 3 + Math.floor(r() * 4)
    for (let i = 0; i < leaving; i++) {
      const nights = 1 + Math.floor(r() * 3)
      const typeId = randomType()
      const b = makeBooking({ typeId, checkIn: addDays(checkOut, -nights), checkOut, source: randomSource(), addOnIds: randomAddOns(), status: 'checked_out' })
      const candidates = s.rooms.filter((x) => x.typeId === typeId)
      b.roomNumber = pickOne(candidates).number
      b.checkedInAt = at(b.checkIn, 14)
      b.checkedOutAt = at(checkOut, 11)
      const extras: QuoteLine[] = []
      const nService = Math.floor(r() * 3)
      for (let k = 0; k < nService; k++) {
        const item = pickOne(foodItems)
        const qty = 1 + Math.floor(r() * 2)
        extras.push({ label: `Room service — ${item.name} × ${qty}`, amount: item.price * qty })
      }
      const inv = invoiceLines(b.quote.lines, extras, s.settings.taxRate)
      const invoice: Invoice = {
        id: makeId('inv', r),
        number: `INV-${String(s.settings.invoiceSeq++).padStart(4, '0')}`,
        bookingId: b.id,
        ...inv,
        prepaid: 0,
        issuedAt: b.checkedOutAt,
        paidWith: b.payment ?? 'cash',
        paidAt: b.checkedOutAt,
      }
      b.invoiceId = invoice.id
      s.invoices.push(invoice)
      s.bookings.push(b)
    }
  }

  // Feedback from some past guests.
  const past = s.bookings.filter((b) => b.status === 'checked_out')
  COMMENTS.forEach(([rating, comment], i) => {
    const b = past[past.length - 1 - i * 3]
    s.feedback.push({ id: makeId('fb', r), bookingId: b.id, guestName: b.guest.name, rating, comment, at: (b.checkedOutAt ?? now) + 2 * HOUR })
  })

  // --- Guests in the hotel right now --------------------------------------
  const inHouse: [string, number, number][] = [
    // room, nights already stayed, nights left (0 = leaving today)
    ['101', 1, 2],
    ['102', 2, 0],
    ['103', 1, 1],
    ['201', 3, 1],
    ['203', 1, 2],
    ['204', 2, 1],
    ['205', 1, 0],
    ['206', 1, 3],
    ['301', 2, 2],
    ['302', 1, 1],
    ['303', 1, 2],
  ]
  for (const [n, before, after] of inHouse) {
    const room = roomNo(n)
    const checkIn = addDays(today, -before)
    const b = makeBooking({ typeId: room.typeId, checkIn, checkOut: addDays(today, after), source: randomSource(), addOnIds: randomAddOns(), status: 'checked_in' })
    b.roomNumber = n
    b.checkedInAt = at(checkIn, 14)
    room.status = 'occupied'
    room.token = makeToken(r)
    room.bookingId = b.id
    s.bookings.push(b)
  }
  roomNo('106').status = 'maintenance'
  for (const n of ['104', '207']) {
    roomNo(n).status = 'cleaning'
    s.housekeeping.push({ id: makeId('hk', r), roomNumber: n, reason: 'checkout', createdAt: now - 2 * HOUR, doneAt: null })
  }

  // --- Arriving today ---------------------------------------------------------
  const arrivals: [RoomTypeId, number, BookingSource][] = [
    ['standard', 2, 'third-party'],
    ['deluxe', 2, 'website'],
    ['suite', 3, 'website'],
  ]
  for (const [typeId, nights, source] of arrivals) {
    const b = makeBooking({ typeId, checkIn: today, checkOut: addDays(today, nights), source, addOnIds: ['breakfast'], status: 'confirmed' })
    if (typeId === 'deluxe') {
      b.precheckin = { coGuests: b.guest.guests > 1 ? ['Sara ' + b.guest.name.split(' ')[1]] : [], idNumber: '35202-1234567-1', idKind: 'cnic', idImageKey: null, arrivalTime: '15:00', at: now - 5 * HOUR }
    }
    s.bookings.push(b)
  }

  // --- Future bookings so the calendar has life ------------------------------
  for (let i = 0; i < 26; i++) {
    const checkIn = addDays(today, 1 + Math.floor(r() * 40))
    const nights = 1 + Math.floor(r() * 3)
    const typeId = randomType()
    const checkOut = addDays(checkIn, nights)
    if (!canBook(s, typeId, checkIn, checkOut, now)) continue
    s.bookings.push(makeBooking({ typeId, checkIn, checkOut, source: randomSource(), addOnIds: randomAddOns(), status: 'confirmed' }))
  }

  // --- Room service activity ---------------------------------------------------
  const order = (room: string, status: Order['status'], minsAgo: number, items: [string, number][], staffId: string | null = null): Order => {
    const lines = items.map(([id, qty]) => {
      const m = MENU.find((x) => x.id === id)!
      return { itemId: id, name: m.name, qty, price: m.price }
    })
    const department = MENU.find((x) => x.id === items[0][0])!.department
    return {
      id: makeId('or', r),
      roomNumber: room,
      bookingId: roomNo(room).bookingId!,
      department,
      lines,
      note: '',
      status,
      staffId,
      createdAt: now - minsAgo * 60_000,
      updatedAt: now - Math.max(0, minsAgo - 5) * 60_000,
    }
  }
  s.orders.push(
    order('101', 'delivered', 180, [['water', 2]], 'st_imran'),
    order('203', 'delivered', 95, [['karahi', 1], ['paratha', 2]], 'st_usman'),
    order('301', 'delivered', 60, [['chai', 3]], 'st_nadia'),
    order('203', 'on_the_way', 14, [['chai', 2]], 'st_nadia'),
    order('204', 'new', 4, [['sandwich', 1], ['coffee', 1]]),
    order('301', 'new', 2, [['towel', 2]]),
    order('206', 'on_the_way', 9, [['blanket', 1]], 'st_sana'),
  )
  s.orders.forEach((o) => {
    for (const l of o.lines) {
      const stockId = MENU.find((m) => m.id === l.itemId)?.stockId
      const st = stockId && s.stock.find((x) => x.id === stockId)
      if (st) st.qty -= l.qty
    }
  })

  const issues: Issue[] = [
    { id: makeId('is', r), roomNumber: '204', bookingId: roomNo('204').bookingId!, text: 'The AC/heater is slow to warm the room.', at: now - 40 * 60_000, resolvedAt: null },
    { id: makeId('is', r), roomNumber: '103', bookingId: roomNo('103').bookingId!, text: 'TV remote not working.', at: now - DAY, resolvedAt: now - DAY + 30 * 60_000 },
  ]
  s.issues.push(...issues)

  return s
}
