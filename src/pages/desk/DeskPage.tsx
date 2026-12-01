import { BadgeCheck, IdCard, QrCode, Search } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { findBooking } from '../../domain/bookings'
import { formatDate, todayKey } from '../../domain/dates'
import { roomByToken } from '../../domain/stay'
import type { Booking } from '../../domain/types'
import { hotel, useHotel, useNow } from '../../state/hotel'
import { Badge, Button, cx, EmptyState, inputCls, Modal } from '../../ui/kit'
import { QrScanner } from '../../ui/QrScanner'
import { CheckInPanel } from './CheckInPanel'
import { CheckOutPanel } from './CheckOutPanel'
import { WalkInForm } from './WalkInForm'

type Tab = 'arrivals' | 'inhouse' | 'departures' | 'walkin'

function Row({ b, right, onOpen }: { b: Booking; right?: ReactNode; onOpen: () => void }) {
  const type = useHotel((s) => s.roomTypes.find((t) => t.id === b.typeId)?.name)
  return (
    <button onClick={onOpen} className="flex w-full items-center gap-4 rounded-2xl bg-snow px-4 py-3 text-left hover:ring-2 hover:ring-pine/30">
      <div className="tabular w-14 shrink-0 font-display text-xl font-semibold text-pine">{b.roomNumber ?? '—'}</div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{b.guest.name}</div>
        <div className="truncate text-sm text-muted">
          {type}, {formatDate(b.checkIn)} to {formatDate(b.checkOut)}, {b.code}
        </div>
      </div>
      {right}
    </button>
  )
}

export function DeskPage() {
  const now = useNow(30_000)
  const today = todayKey(now)
  const [tab, setTab] = useState<Tab>('arrivals')
  const [open, setOpen] = useState<{ bookingId?: string; checkin?: boolean } | null>(null)
  const [scanOpen, setScanOpen] = useState(false)
  const [q, setQ] = useState('')
  const [notFound, setNotFound] = useState<string | null>(null)

  const bookings = useHotel((s) => s.bookings)
  const lists = useMemo(() => {
    const arrivals = bookings.filter((b) => b.status === 'confirmed' && b.checkIn <= today && b.checkOut > today)
    const inhouse = bookings.filter((b) => b.status === 'checked_in').sort((a, b) => Number(a.roomNumber) - Number(b.roomNumber))
    const departures = inhouse.filter((b) => b.checkOut <= today)
    return { arrivals, inhouse, departures }
  }, [bookings, today])
  const openBooking = useHotel((s) => (open?.bookingId ? s.bookings.find((b) => b.id === open.bookingId) : undefined))

  const search = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (t.length < 2) return null
    return bookings
      .filter((b) => b.status !== 'held' && (b.code.toLowerCase().includes(t) || b.guest.name.toLowerCase().includes(t) || b.roomNumber === t))
      .slice(0, 8)
  }, [q, bookings])

  const onScan = (r: { kind: 'booking'; code: string } | { kind: 'stay'; token: string }) => {
    setScanOpen(false)
    const s = hotel.get()
    if (r.kind === 'booking') {
      const b = findBooking(s, r.code)
      if (b) setOpen({ bookingId: b.id, checkin: b.status === 'confirmed' })
      else setNotFound(`No booking ${r.code}.`)
    } else {
      const at = roomByToken(s, r.token)
      if (at) setOpen({ bookingId: at.booking.id })
      else setNotFound('That room QR is no longer active.')
    }
  }

  const TABS: [Tab, string, number?][] = [
    ['arrivals', 'Arrivals', lists.arrivals.length],
    ['inhouse', 'In house', lists.inhouse.length],
    ['departures', 'Departures', lists.departures.length],
    ['walkin', 'Walk-in'],
  ]

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Button onClick={() => (setNotFound(null), setScanOpen(true))}>
          <QrCode size={16} /> Scan booking QR
        </Button>
        <div className="relative min-w-60 flex-1">
          <Search size={16} className="absolute top-3 left-3 text-muted" />
          <input className={`${inputCls} pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, booking code or room" aria-label="Search bookings" />
          {search && (
            <div className="absolute inset-x-0 top-full z-20 mt-1 space-y-1 rounded-2xl bg-mist-2 p-2 shadow-xl">
              {search.length === 0 && <div className="p-3 text-sm text-muted">No matches.</div>}
              {search.map((b) => (
                <Row key={b.id} b={b} onOpen={() => (setOpen({ bookingId: b.id, checkin: b.status === 'confirmed' }), setQ(''))} right={<Badge>{b.status.replace('_', ' ')}</Badge>} />
              ))}
            </div>
          )}
        </div>
      </div>
      {notFound && <p className="mb-4 rounded-xl bg-bad/10 p-3 text-sm text-bad">{notFound}</p>}

      <div className="mb-4 flex gap-1 overflow-x-auto">
        {TABS.map(([id, label, n]) => (
          <button key={id} onClick={() => setTab(id)} className={cx('shrink-0 rounded-full px-4 py-2 text-sm font-semibold', tab === id ? 'bg-pine text-snow' : 'bg-snow hover:bg-mist-2')}>
            {label}
            {n !== undefined && <span className="tabular ml-1.5 opacity-70">{n}</span>}
          </button>
        ))}
      </div>

      {tab === 'arrivals' && (
        <div className="space-y-2">
          {lists.arrivals.length === 0 && <EmptyState title="No more arrivals today" />}
          {lists.arrivals.map((b) => (
            <Row
              key={b.id}
              b={b}
              onOpen={() => setOpen({ bookingId: b.id, checkin: true })}
              right={
                b.precheckin ? (
                  <Badge tone="ok"><BadgeCheck size={14} /> Pre-checked-in</Badge>
                ) : (
                  <Badge tone="warn"><IdCard size={14} /> Needs ID</Badge>
                )
              }
            />
          ))}
        </div>
      )}
      {tab === 'inhouse' && (
        <div className="space-y-2">
          {lists.inhouse.map((b) => (
            <Row key={b.id} b={b} onOpen={() => setOpen({ bookingId: b.id })} right={b.checkOut <= today ? <Badge tone="lantern">Leaves today</Badge> : undefined} />
          ))}
        </div>
      )}
      {tab === 'departures' && (
        <div className="space-y-2">
          {lists.departures.length === 0 && <EmptyState title="Everyone due out has checked out" />}
          {lists.departures.map((b) => (
            <Row key={b.id} b={b} onOpen={() => setOpen({ bookingId: b.id })} right={<Badge tone="lantern">Check out</Badge>} />
          ))}
        </div>
      )}
      {tab === 'walkin' && (
        <div className="rounded-3xl bg-mist-2/50 p-5">
          <WalkInForm />
        </div>
      )}

      <Modal open={scanOpen} onClose={() => setScanOpen(false)} title="Scan a booking QR">
        <QrScanner onResult={onScan} />
      </Modal>
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.checkin ? (openBooking?.status === 'checked_in' ? `Checked in to room ${openBooking.roomNumber}` : 'Check in') : openBooking?.status === 'checked_in' ? `Room ${openBooking.roomNumber}` : openBooking?.status === 'checked_out' ? 'Invoice' : 'Check in'} wide>
        {openBooking &&
          (open?.checkin && (openBooking.status === 'confirmed' || openBooking.status === 'checked_in') ? (
            <CheckInPanel booking={openBooking} />
          ) : openBooking.status === 'checked_in' || (openBooking.status === 'checked_out' && openBooking.invoiceId) ? (
            <CheckOutPanel booking={openBooking} />
          ) : openBooking.status === 'confirmed' ? (
            <CheckInPanel booking={openBooking} />
          ) : (
            <p className="text-muted">
              Booking {openBooking.code} is {openBooking.status.replace('_', ' ')}.
            </p>
          ))}
      </Modal>
    </div>
  )
}
