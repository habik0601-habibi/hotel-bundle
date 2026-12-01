import { CreditCard, Lock, Smartphone, Wallet } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { cancelBooking, confirmBooking, holdBooking, type HoldFail } from '../../domain/bookings'
import { formatDate, todayKey } from '../../domain/dates'
import { normalisePkPhone } from '../../domain/phone'
import { formatPKR, quoteStay } from '../../domain/pricing'
import type { PaymentMethod } from '../../domain/types'
import { act, useHotel, useNow } from '../../state/hotel'
import { useBookingDraft } from '../../state/session'
import { Button, Card, cx, Field, inputCls } from '../../ui/kit'
import { PriceBreakdown } from '../../ui/PriceBreakdown'

const HOLD_ERRORS: Record<HoldFail, string> = {
  'sold-out': 'Someone just booked the last room for these dates.',
  'invalid-dates': 'These dates are no longer valid. Pick new dates.',
  'bad-promo': 'That promo code is not valid.',
  'too-many-guests': 'Too many guests for this room type.',
}

const METHODS: { id: PaymentMethod; label: string; icon: typeof CreditCard; note: string }[] = [
  { id: 'card', label: 'Card', icon: CreditCard, note: 'Visa or Mastercard' },
  { id: 'jazzcash', label: 'JazzCash', icon: Smartphone, note: 'Mobile wallet' },
  { id: 'easypaisa', label: 'Easypaisa', icon: Smartphone, note: 'Mobile wallet' },
  { id: 'pay-at-hotel', label: 'Pay at hotel', icon: Wallet, note: 'Cash or card on arrival' },
]

export function BookPage() {
  const draft = useBookingDraft()
  const navigate = useNavigate()
  const now = useNow(1000)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [touched, setTouched] = useState(false)
  const [bookingId, setBookingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [method, setMethod] = useState<PaymentMethod>('card')
  const [busy, setBusy] = useState(false)
  const confirmed = useRef(false)

  const type = useHotel((s) => s.roomTypes.find((t) => t.id === draft.typeId))
  const booking = useHotel((s) => (bookingId ? s.bookings.find((b) => b.id === bookingId) : undefined))
  const quote = useHotel((s) =>
    draft.checkIn && draft.checkOut
      ? quoteStay(s, { typeId: draft.typeId, checkIn: draft.checkIn, checkOut: draft.checkOut, addOnIds: draft.addOnIds, direct: true }, todayKey())
      : null,
  )

  // Leaving the page with an unpaid hold gives the room back.
  const holdRef = useRef<string | null>(null)
  holdRef.current = bookingId
  useEffect(
    () => () => {
      const id = holdRef.current
      if (id && !confirmed.current) void act((d) => (d.bookings.find((b) => b.id === id)?.status === 'held' ? cancelBooking(d, id) : null))
    },
    [],
  )

  if (!draft.checkIn || !draft.checkOut || !type) return <Navigate to={`/rooms/${draft.typeId}#dates`} replace />

  const phoneOk = normalisePkPhone(phone) !== null
  const nameOk = name.trim().length >= 2
  const left = booking?.holdExpiresAt ? Math.max(0, booking.holdExpiresAt - now) : 0
  const expired = !!booking && booking.status === 'held' && left === 0
  const mm = String(Math.floor(left / 60000)).padStart(2, '0')
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0')

  async function hold(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (!phoneOk || !nameOk) return
    setBusy(true)
    setError(null)
    const r = await act((d) =>
      holdBooking(
        d,
        {
          typeId: draft.typeId,
          checkIn: draft.checkIn!,
          checkOut: draft.checkOut!,
          addOnIds: draft.addOnIds,
          guest: { name: name.trim(), phone: phone.trim(), email: email.trim() || undefined, guests: draft.guests },
          source: 'website',
        },
        Date.now(),
      ),
    )
    setBusy(false)
    if (r.ok) setBookingId(r.booking.id)
    else setError(HOLD_ERRORS[r.reason])
  }

  async function pay() {
    if (!bookingId) return
    setBusy(true)
    const r = await act((d) => confirmBooking(d, bookingId, method, Date.now()))
    setBusy(false)
    if (r.ok) {
      confirmed.current = true
      navigate(`/booking/${r.booking.code}?new=1`)
    } else if (r.reason === 'expired') setError('expired')
    else setError('gone')
  }

  const showExpired = expired || error === 'expired' || error === 'gone' || (!!booking && booking.status === 'cancelled')
  const shown = booking?.quote ?? (quote?.ok ? quote.quote : null)

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link to={`/rooms/${type.id}#dates`} className="text-sm text-muted underline">
        Back to {type.name}
      </Link>
      <h1 className="mt-3 text-4xl font-semibold">{bookingId ? 'Pay and confirm' : 'Your details'}</h1>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div>
          {!bookingId && (
            <form onSubmit={hold} className="space-y-4" noValidate>
              <Field label="Full name" error={touched && !nameOk ? 'Enter the name the booking should be under.' : null}>
                <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </Field>
              <Field label="Mobile number" hint="We send your booking and invoice on WhatsApp." error={touched && !phoneOk ? 'Enter a Pakistani mobile number, e.g. 0300 1234567.' : null}>
                <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="0300 1234567" />
              </Field>
              <Field label="Email (optional)">
                <input className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" />
              </Field>
              {error && error !== 'expired' && (
                <div className="rounded-2xl bg-bad/10 p-4 text-sm text-bad">
                  {error}{' '}
                  <Link to={`/rooms/${type.id}#dates`} className="font-semibold underline">
                    Check availability again
                  </Link>
                </div>
              )}
              <Button type="submit" size="lg" variant="lantern" disabled={busy} className="w-full sm:w-auto">
                Hold my room for 10 minutes
              </Button>
            </form>
          )}

          {bookingId && !showExpired && (
            <div className="space-y-5">
              <div className="flex items-center gap-3 rounded-2xl bg-pine p-4 text-snow">
                <Lock size={18} className="text-lantern" />
                <div className="flex-1 text-sm">Your room is held while you pay.</div>
                <div className="tabular font-display text-2xl font-semibold text-lantern" aria-live="polite">
                  {mm}:{ss}
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {METHODS.map(({ id, label, icon: Icon, note }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMethod(id)}
                    aria-pressed={method === id}
                    className={cx('flex items-center gap-3 rounded-2xl border-2 bg-snow p-4 text-left', method === id ? 'border-pine' : 'border-transparent')}
                  >
                    <Icon className="text-pine" size={22} />
                    <span>
                      <span className="block font-semibold">{label}</span>
                      <span className="block text-sm text-muted">{note}</span>
                    </span>
                  </button>
                ))}
              </div>
              {method === 'card' && (
                <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
                  <input className={inputCls} defaultValue="4242 4242 4242 4242" aria-label="Card number (demo)" />
                  <input className={inputCls} defaultValue="12/29" aria-label="Expiry (demo)" />
                  <input className={inputCls} defaultValue="123" aria-label="CVC (demo)" />
                </div>
              )}
              {(method === 'jazzcash' || method === 'easypaisa') && <input className={inputCls} defaultValue={phone} aria-label="Wallet number (demo)" />}
              <p className="rounded-xl bg-lantern/20 px-3 py-2 text-sm font-semibold text-walnut">Demo — no money is charged.</p>
              <Button size="lg" variant="lantern" onClick={pay} disabled={busy} className="w-full sm:w-auto">
                {method === 'pay-at-hotel' ? 'Confirm booking' : `Pay ${shown ? formatPKR(shown.total) : ''} and confirm`}
              </Button>
            </div>
          )}

          {showExpired && (
            <div className="rounded-3xl bg-bad/10 p-6">
              <h2 className="text-2xl font-semibold text-bad">{expired || error === 'expired' ? 'Your 10-minute hold ran out' : 'This hold was cancelled'}</h2>
              <p className="mt-1 text-slate">
                {expired || error === 'expired' ? 'The room was released so other guests can book it.' : 'The hotel released this room before payment finished.'} Your choices are saved.
              </p>
              <Link to={`/rooms/${type.id}#dates`} className="mt-4 inline-block rounded-full bg-pine px-5 py-2.5 font-semibold text-snow">
                Check availability again
              </Link>
            </div>
          )}
        </div>

        <Card className="h-fit p-5">
          <div className="font-display text-xl font-semibold">{type.name}</div>
          <div className="mt-1 text-sm text-muted">
            {formatDate(draft.checkIn, { weekday: 'short', day: 'numeric', month: 'short' })} to {formatDate(draft.checkOut, { weekday: 'short', day: 'numeric', month: 'short' })},{' '}
            {draft.guests} guest{draft.guests > 1 ? 's' : ''}
          </div>
          {shown && <PriceBreakdown className="mt-4" lines={shown.lines} total={shown.total} />}
        </Card>
      </div>
    </div>
  )
}
