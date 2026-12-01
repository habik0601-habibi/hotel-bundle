import confetti from 'canvas-confetti'
import { CheckCircle2 } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { findBooking } from '../../domain/bookings'
import { formatDate } from '../../domain/dates'
import type { Booking } from '../../domain/types'
import { useHotel } from '../../state/hotel'
import { QrCode } from '../../ui/chrome'
import { Badge, Card, type Tone } from '../../ui/kit'
import { PriceBreakdown } from '../../ui/PriceBreakdown'

export const bookingQrValue = (code: string) => `AHB:${code}`

const STATUS: Record<Booking['status'], [string, Tone]> = {
  held: ['Waiting for payment', 'warn'],
  confirmed: ['Confirmed', 'ok'],
  checked_in: ['Checked in', 'pine'],
  checked_out: ['Stay completed', 'neutral'],
  cancelled: ['Cancelled', 'bad'],
}

export function BookingPage() {
  const { code = '' } = useParams()
  const [params] = useSearchParams()
  const fresh = params.get('new') === '1'
  const b = useHotel((s) => findBooking(s, code))
  const type = useHotel((s) => s.roomTypes.find((t) => t.id === b?.typeId))

  useEffect(() => {
    if (fresh && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.3 }, colors: ['#e3a23b', '#1e3a2f', '#f7f9f8'] })
    }
  }, [fresh])

  if (!b || !type) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-3xl font-semibold">We couldn't find booking {code}.</h1>
        <Link to="/my-booking" className="mt-4 inline-block underline">
          Look up your booking
        </Link>
      </div>
    )
  }

  const [label, tone] = STATUS[b.status]
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      {fresh && (
        <div className="mb-6 flex items-center gap-3 text-ok">
          <CheckCircle2 />
          <span className="font-semibold">Booking confirmed. See you in Murree, {b.guest.name.split(' ')[0]}.</span>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-4xl font-semibold">Booking {b.code}</h1>
        <Badge tone={tone}>{label}</Badge>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-[260px_1fr]">
        <Card className="flex flex-col items-center p-5 text-center">
          <QrCode value={bookingQrValue(b.code)} size={200} />
          <p className="mt-3 text-sm text-muted">Show this at reception for one-tap check-in.</p>
        </Card>
        <Card className="p-5">
          <div className="font-display text-2xl font-semibold">{type.name}</div>
          <div className="mt-1 text-muted">
            {formatDate(b.checkIn, { weekday: 'long', day: 'numeric', month: 'long' })} to {formatDate(b.checkOut, { weekday: 'long', day: 'numeric', month: 'long' })}
          </div>
          <div className="mt-1 text-sm text-muted">
            {b.guest.name}, {b.guest.guests} guest{b.guest.guests > 1 ? 's' : ''}
            {b.roomNumber && `, room ${b.roomNumber}`}
          </div>
          <PriceBreakdown className="mt-5" lines={b.quote.lines} total={b.quote.total} />
          <div className="mt-2 text-xs text-muted">{b.payment === 'pay-at-hotel' ? 'To pay at the hotel.' : 'Paid (demo).'}</div>
        </Card>
      </div>

      {b.status === 'confirmed' && (
        <div className="mt-6 flex flex-col gap-4 rounded-[28px] bg-pine p-6 text-snow sm:flex-row sm:items-center">
          <div className="flex-1">
            <div className="font-display text-2xl font-semibold">{b.precheckin ? "You're ready for 1-tap check-in" : 'Skip the queue at reception'}</div>
            <p className="mt-1 text-snow/80">
              {b.precheckin ? 'Your ID is with us. Just show the QR code when you arrive.' : 'Upload your CNIC or passport now and check-in takes one tap when you arrive.'}
            </p>
          </div>
          <Link to={`/checkin/${b.code}`} className="rounded-full bg-lantern px-5 py-3 text-center font-semibold text-slate">
            {b.precheckin ? 'Edit check-in details' : 'Check in online'}
          </Link>
        </div>
      )}
      {b.status === 'checked_out' && (
        <Link to={`/feedback/${b.code}`} className="mt-6 inline-block font-semibold text-pine underline">
          Tell us about your stay
        </Link>
      )}
    </div>
  )
}
