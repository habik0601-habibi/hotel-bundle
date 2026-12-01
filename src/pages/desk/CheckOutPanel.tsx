import { AlertTriangle } from 'lucide-react'
import { useState } from 'react'
import { deleteImage } from '../../core/blobs'
import { buildInvoiceLines, checkOut } from '../../domain/checkout'
import { formatDate } from '../../domain/dates'
import { formatPKR } from '../../domain/pricing'
import type { Booking } from '../../domain/types'
import { act, useHotel } from '../../state/hotel'
import { Button } from '../../ui/kit'
import { PriceBreakdown } from '../../ui/PriceBreakdown'
import { InvoiceView } from './InvoiceView'
import { RoomQrCard } from './RoomQrCard'

export function CheckOutPanel({ booking }: { booking: Booking }) {
  const preview = useHotel((s) => buildInvoiceLines(s, booking.id))
  const openPaid = useHotel((s) => s.orders.filter((o) => o.bookingId === booking.id && o.status !== 'delivered' && o.department !== 'frontdesk' && o.lines.some((l) => l.price > 0)))
  const [deleteId, setDeleteId] = useState(true)
  const [showQr, setShowQr] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const prepaid = booking.payment && booking.payment !== 'pay-at-hotel' && preview ? Math.min(booking.quote.total, preview.total) : 0

  if (booking.status === 'checked_out' && booking.invoiceId) return <InvoiceView invoiceId={booking.invoiceId} />
  if (booking.status !== 'checked_in' || !preview) return null

  const go = async () => {
    setError(null)
    const key = booking.precheckin?.idImageKey
    const r = await act((d) => {
      const res = checkOut(d, booking.id, Date.now())
      if (res.ok && deleteId) {
        const b = d.bookings.find((x) => x.id === booking.id)
        if (b?.precheckin) b.precheckin.idImageKey = null
      }
      return res
    })
    if (r.ok && deleteId && key) await deleteImage(key)
    if (!r.ok) setError(r.reason === 'open-orders' ? 'Room service is still on its way. Deliver or cancel it first.' : 'This guest is not checked in.')
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="font-display text-2xl font-semibold">{booking.guest.name}</div>
        <div className="text-sm text-muted">
          Room {booking.roomNumber}, {formatDate(booking.checkIn)} to {formatDate(booking.checkOut)}, {booking.code}
        </div>
      </div>
      <PriceBreakdown lines={preview.lines} total={preview.total} className="rounded-2xl bg-snow p-4" />
      {prepaid > 0 && (
        <div className="flex justify-between rounded-2xl bg-ok/10 px-4 py-3 text-sm">
          <span>Paid at booking, so the guest pays {formatPKR(Math.max(0, preview.total - prepaid))} now</span>
          <span className="tabular font-semibold text-ok">-{formatPKR(prepaid)}</span>
        </div>
      )}
      {openPaid.length > 0 && (
        <div className="flex gap-2 rounded-xl bg-warn/10 p-3 text-sm text-warn">
          <AlertTriangle size={18} className="shrink-0" />
          <span>
            Still on its way: {openPaid.flatMap((o) => o.lines.map((l) => `${l.qty} × ${l.name}`)).join(', ')}. Deliver it on the staff board before check-out.
          </span>
        </div>
      )}
      {booking.precheckin?.idImageKey && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={deleteId} onChange={(e) => setDeleteId(e.target.checked)} className="size-4 accent-pine" />
          Delete the guest's ID photo at check-out
        </label>
      )}
      {error && <p className="rounded-xl bg-bad/10 p-3 text-sm text-bad">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="lg" variant="lantern" onClick={go} disabled={openPaid.length > 0}>
          Check out and create invoice
        </Button>
        <Button size="lg" variant="ghost" onClick={() => setShowQr(!showQr)}>
          {showQr ? 'Hide room card' : 'Room QR card'}
        </Button>
      </div>
      {showQr && booking.roomNumber && <RoomQrCard roomNumber={booking.roomNumber} />}
    </div>
  )
}
