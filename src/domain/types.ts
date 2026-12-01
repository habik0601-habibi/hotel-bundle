// Every record the hotel keeps. One HotelState document holds them all.

export type DateKey = string // 'YYYY-MM-DD' in local time

/** Built-in types are 'standard' | 'deluxe' | 'suite'; the owner can add more. */
export type RoomTypeId = string

/** A spot the owner marked on a room's 360° photo (u, v = 0..1 across / down the photo). */
export interface TourHotspot {
  id: string
  label: string
  detail: string
  u: number
  v: number
  /** The "Book this room" marker. */
  book?: boolean
}

/** 360° tour the owner made for a room type they added. */
export interface RoomTour {
  /** 'idb:<key>' for a photo kept in this browser's IndexedDB, or a URL. */
  image: string
  /** Starting look direction (radians). */
  yaw: number
  hotspots: TourHotspot[]
}

export interface RoomType {
  id: RoomTypeId
  name: string
  nightly: number
  maxGuests: number
  bed: string
  sizeM2: number
  view: string
  features: string[]
  sceneId: string
  blurb: string
  /** Small card photo (data URL) for owner-added types. */
  thumb?: string
  /** Owner-made 360° tour; built-in types use the photos in public/tours. */
  tour?: RoomTour
}

export type RoomStatus = 'vacant' | 'occupied' | 'cleaning' | 'maintenance'

export interface Room {
  number: string
  floor: number
  typeId: RoomTypeId
  status: RoomStatus
  token: string | null
  bookingId: string | null
}

export type AddOnUnit = 'per-night' | 'per-stay'

export interface AddOn {
  id: string
  name: string
  price: number
  unit: AddOnUnit
  icon: string
  freeWithDirect?: boolean
}

export type BookingSource = 'website' | 'desk' | 'third-party'
export type BookingStatus = 'held' | 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled'
export type PaymentMethod = 'card' | 'jazzcash' | 'easypaisa' | 'cash' | 'pay-at-hotel'

export interface GuestInfo {
  name: string
  phone: string
  email?: string
  guests: number
}

export interface Precheckin {
  coGuests: string[]
  idNumber: string
  idKind: 'cnic' | 'passport'
  idImageKey: string | null
  arrivalTime: string
  at: number
}

export interface QuoteLine {
  label: string
  amount: number
}

export interface Quote {
  nights: number
  roomTotal: number
  addOnsTotal: number
  discount: number
  subtotal: number
  tax: number
  total: number
  lines: QuoteLine[]
  /** Tax rate in force when the guest booked; the final invoice uses it too. */
  taxRate: number
}

export interface Booking {
  id: string
  code: string
  typeId: RoomTypeId
  checkIn: DateKey
  checkOut: DateKey
  guest: GuestInfo
  addOnIds: string[]
  source: BookingSource
  direct: boolean
  promo: string | null
  status: BookingStatus
  holdExpiresAt: number | null
  createdAt: number
  quote: Quote
  payment: PaymentMethod | null
  precheckin: Precheckin | null
  roomNumber: string | null
  checkedInAt: number | null
  checkedOutAt: number | null
  invoiceId: string | null
}

export type Department = 'kitchen' | 'housekeeping' | 'maintenance' | 'frontdesk'

export interface MenuItem {
  id: string
  name: string
  price: number
  department: Department
  category: 'free' | 'food' | 'drinks' | 'service'
  stockId?: string
}

export type OrderStatus = 'new' | 'on_the_way' | 'delivered' | 'cancelled'

export interface OrderLine {
  itemId: string
  name: string
  qty: number
  price: number
}

export interface Order {
  id: string
  roomNumber: string
  bookingId: string
  department: Department
  lines: OrderLine[]
  note: string
  status: OrderStatus
  staffId: string | null
  createdAt: number
  updatedAt: number
}

export interface StockItem {
  id: string
  name: string
  qty: number
  lowAt: number
  unit: string
}

export interface StaffMember {
  id: string
  name: string
  role: 'reception' | 'kitchen' | 'housekeeping' | 'maintenance' | 'manager'
  onShift: boolean
}

export interface HousekeepingTask {
  id: string
  roomNumber: string
  reason: 'checkout' | 'request'
  createdAt: number
  doneAt: number | null
}

export interface Invoice {
  id: string
  number: string
  bookingId: string
  lines: QuoteLine[]
  subtotal: number
  tax: number
  total: number
  /** Already paid when the guest booked (card / wallet), credited on this invoice. */
  prepaid: number
  issuedAt: number
  paidWith: PaymentMethod | null
  paidAt: number | null
}

export interface Feedback {
  id: string
  bookingId: string
  guestName: string
  rating: 1 | 2 | 3 | 4 | 5
  comment: string
  at: number
}

export interface Issue {
  id: string
  roomNumber: string
  bookingId: string
  text: string
  at: number
  resolvedAt: number | null
}

export interface Settings {
  hotelName: string
  taxRate: number
  directDiscount: number
  wifiName: string
  wifiPassword: string
  googleReviewUrl: string
  promoCodes: string[]
  invoiceSeq: number
  ownerPhone: string
}

export interface HotelState {
  settings: Settings
  roomTypes: RoomType[]
  rooms: Room[]
  addOns: AddOn[]
  menu: MenuItem[]
  stock: StockItem[]
  staff: StaffMember[]
  bookings: Booking[]
  orders: Order[]
  housekeeping: HousekeepingTask[]
  invoices: Invoice[]
  feedback: Feedback[]
  issues: Issue[]
}

export type Fail<R extends string> = { ok: false; reason: R }
