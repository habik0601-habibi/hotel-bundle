import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cancelBooking } from '../../domain/bookings'
import { formatDate } from '../../domain/dates'
import { formatPKR } from '../../domain/pricing'
import type { Booking, BookingSource, BookingStatus } from '../../domain/types'
import { act, useHotel, useNow } from '../../state/hotel'
import { Badge, Button, cx, inputCls, Modal, type Tone } from '../../ui/kit'
import { PriceBreakdown } from '../../ui/PriceBreakdown'
import { SOURCE_COLOR, SOURCE_LABEL } from './charts'

const STATUS: Record<BookingStatus, [string, Tone]> = {
  held: ['Being paid', 'warn'],
  confirmed: ['Confirmed', 'ok'],
  checked_in: ['In house', 'pine'],
  checked_out: ['Stayed', 'neutral'],
  cancelled: ['Cancelled', 'bad'],
}

const label = (b: Booking, now: number): [string, Tone] =>
  b.status === 'held' && (b.holdExpiresAt ?? 0) <= now ? ['Hold expired (unpaid)', 'neutral'] : STATUS[b.status]

export function BookingsTab() {
  const now = useNow(30_000)
  const bookings = useHotel((s) => s.bookings)
  const types = useHotel((s) => s.roomTypes)
  const [status, setStatus] = useState<BookingStatus | 'all'>('all')
  const [source, setSource] = useState<BookingSource | 'all'>('all')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Booking | null>(null)
  const [confirm, setConfirm] = useState(false)
  const live = open ? bookings.find((b) => b.id === open.id) : undefined

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return bookings
      .filter((b) => (status === 'all' || b.status === status) && (source === 'all' || b.source === source))
      .filter((b) => !t || b.code.toLowerCase().includes(t) || b.guest.name.toLowerCase().includes(t))
      .sort((a, b) => b.checkIn.localeCompare(a.checkIn))
  }, [bookings, status, source, q])

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1">
          <Search size={16} className="absolute top-3 left-3 text-muted" />
          <input className={`${inputCls} pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search guest or code" aria-label="Search bookings" />
        </div>
        <select className={`${inputCls} w-auto`} value={status} onChange={(e) => setStatus(e.target.value as BookingStatus | 'all')} aria-label="Status">
          <option value="all">All statuses</option>
          {(Object.keys(STATUS) as BookingStatus[]).map((k) => (
            <option key={k} value={k}>
              {STATUS[k][0]}
            </option>
          ))}
        </select>
        <select className={`${inputCls} w-auto`} value={source} onChange={(e) => setSource(e.target.value as BookingSource | 'all')} aria-label="Channel">
          <option value="all">All channels</option>
          {(Object.keys(SOURCE_LABEL) as BookingSource[]).map((k) => (
            <option key={k} value={k}>
              {SOURCE_LABEL[k]}
            </option>
          ))}
        </select>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-line bg-snow">
        <table className="w-full text-sm">
          <thead className="text-left text-muted">
            <tr className="border-b border-line">
              <th className="px-4 py-3 font-semibold">Guest</th>
              <th className="px-4 py-3 font-semibold">Dates</th>
              <th className="px-4 py-3 font-semibold">Room</th>
              <th className="px-4 py-3 font-semibold">Channel</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 200).map((b) => (
              <tr key={b.id} onClick={() => (setOpen(b), setConfirm(false))} className="cursor-pointer border-b border-line last:border-0 hover:bg-mist">
                <td className="px-4 py-2.5">
                  <div className="font-semibold">{b.guest.name}</div>
                  <div className="text-xs text-muted">{b.code}</div>
                </td>
                <td className="px-4 py-2.5 whitespace-nowrap">
                  {formatDate(b.checkIn)} to {formatDate(b.checkOut)}
                </td>
                <td className="px-4 py-2.5">
                  {types.find((t) => t.id === b.typeId)?.name}
                  {b.roomNumber && <span className="text-muted">, {b.roomNumber}</span>}
                </td>
                <td className="px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full" style={{ background: SOURCE_COLOR[b.source] }} />
                    {b.source === 'website' ? 'Direct' : b.source === 'desk' ? 'Desk' : 'Third-party'}
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  <Badge tone={label(b, now)[1]}>{label(b, now)[0]}</Badge>
                </td>
                <td className={cx('tabular px-4 py-2.5 text-right', b.status === 'cancelled' && 'text-muted line-through')}>{formatPKR(b.quote.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-center text-muted">No bookings match.</p>}
      </div>
      <p className="mt-2 text-xs text-muted">{rows.length} bookings</p>

      <Modal open={!!live} onClose={() => setOpen(null)} title={live ? `${live.guest.name}, ${live.code}` : ''}>
        {live && (
          <div className="space-y-4">
            <div className="text-sm text-muted">
              {types.find((t) => t.id === live.typeId)?.name}, {formatDate(live.checkIn)} to {formatDate(live.checkOut)}, {live.guest.guests} guest
              {live.guest.guests > 1 ? 's' : ''}. {live.guest.phone}.
            </div>
            <Badge tone={label(live, now)[1]}>{label(live, now)[0]}</Badge>
            <PriceBreakdown lines={live.quote.lines} total={live.quote.total} />
            {(live.status === 'confirmed' || (live.status === 'held' && (live.holdExpiresAt ?? 0) > now)) &&
              (confirm ? (
                <Button variant="danger" onClick={() => act((d) => cancelBooking(d, live.id)).then(() => setConfirm(false))}>
                  Yes, cancel this booking
                </Button>
              ) : (
                <Button variant="ghost" onClick={() => setConfirm(true)}>
                  Cancel booking
                </Button>
              ))}
          </div>
        )}
      </Modal>
    </div>
  )
}
