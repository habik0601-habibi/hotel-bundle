import { Camera, CheckCircle2, RotateCcw } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { downscaleImage, getImage, imagesPersist, putImage } from '../../core/blobs'
import { findBooking } from '../../domain/bookings'
import { formatDate } from '../../domain/dates'
import { submitPrecheckin } from '../../domain/stay'
import { act, hotel, useHotel } from '../../state/hotel'
import { QrCode } from '../../ui/chrome'
import { Button, Card, cx, Field, inputCls } from '../../ui/kit'
import { bookingQrValue } from './BookingPage'

const CNIC = /^\d{5}-\d{7}-\d$/
const PASSPORT = /^[A-Z0-9]{6,9}$/

const formatCnic = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 13)
  return [d.slice(0, 5), d.slice(5, 12), d.slice(12)].filter(Boolean).join('-')
}

export function PrecheckinPage() {
  const { code = '' } = useParams()
  const b = useHotel((s) => findBooking(s, code))
  const [editing, setEditing] = useState(false)
  const [kind, setKind] = useState<'cnic' | 'passport'>('cnic')
  const [idNumber, setIdNumber] = useState('')
  const [coGuests, setCoGuests] = useState<string[]>([])
  const [arrival, setArrival] = useState('15:00')
  const [consent, setConsent] = useState(false)
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [persist, setPersist] = useState(true)
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void imagesPersist().then(setPersist)
  }, [])

  // Prefill once per booking / once when editing starts, so writes from
  // other tabs never wipe what the guest is typing.
  const bookingId = b?.id
  useEffect(() => {
    const cur = bookingId ? hotel.get().bookings.find((x) => x.id === bookingId) : undefined
    if (!cur) return
    setCoGuests((c) => (c.length ? c : Array.from({ length: Math.max(0, cur.guest.guests - 1) }, (_, i) => cur.precheckin?.coGuests[i] ?? '')))
  }, [bookingId])
  useEffect(() => {
    const b = bookingId ? hotel.get().bookings.find((x) => x.id === bookingId) : undefined
    if (!b) return
    if (b.precheckin && editing) {
      setKind(b.precheckin.idKind)
      setIdNumber(b.precheckin.idNumber)
      setArrival(b.precheckin.arrivalTime)
      if (b.precheckin.idImageKey) void getImage(b.precheckin.idImageKey).then((img) => img && setPhoto(img))
    }
  }, [bookingId, editing])

  useEffect(() => {
    if (!photo) return setPreview(null)
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  if (!b) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-3xl font-semibold">We couldn't find booking {code}.</h1>
        <Link to="/my-booking" className="mt-4 inline-block underline">
          Look up your booking
        </Link>
      </div>
    )
  }

  if (b.status !== 'confirmed') {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-3xl font-semibold">{b.status === 'checked_in' ? "You're already checked in." : 'Online check-in is closed for this booking.'}</h1>
        <Link to={`/booking/${b.code}`} className="mt-4 inline-block underline">
          Open booking {b.code}
        </Link>
      </div>
    )
  }

  if (b.precheckin && !editing) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <CheckCircle2 className="mx-auto text-ok" size={40} />
        <h1 className="mt-3 text-4xl font-semibold">You're ready for 1-tap check-in</h1>
        <p className="mt-2 text-muted">
          Show this QR code at reception on {formatDate(b.checkIn, { weekday: 'long', day: 'numeric', month: 'long' })}. We expect you around {b.precheckin.arrivalTime}.
        </p>
        <Card className="mx-auto mt-6 inline-block p-5">
          <QrCode value={bookingQrValue(b.code)} size={200} />
          <div className="mt-2 font-display text-lg font-semibold">{b.code}</div>
        </Card>
        <div className="mt-6">
          <Button variant="ghost" onClick={() => setEditing(true)}>
            Edit details
          </Button>
        </div>
      </div>
    )
  }

  const idOk = kind === 'cnic' ? CNIC.test(idNumber) : PASSPORT.test(idNumber)
  const coOk = coGuests.every((c) => c.trim().length >= 2)
  const valid = idOk && coOk && consent && !!photo

  async function onFile(f: File | undefined) {
    if (!f) return
    setError(null)
    try {
      setPhoto(await downscaleImage(f, 1000))
    } catch {
      setError("That file couldn't be read as a photo. Try a JPG or PNG.")
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (!valid || !b) return
    setBusy(true)
    const key = `id:${b.id}`
    await putImage(key, photo!)
    const r = await act((d) => submitPrecheckin(d, b.id, { idKind: kind, idNumber, coGuests, arrivalTime: arrival, idImageKey: key }, Date.now()))
    setBusy(false)
    if (r.ok) setEditing(false)
    else setError(r.reason === 'missing-id' ? 'Enter your ID number.' : 'This booking can no longer be checked in online.')
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-4xl font-semibold">Online check-in</h1>
      <p className="mt-2 text-muted">
        Booking {b.code}, {formatDate(b.checkIn)} to {formatDate(b.checkOut)}. Do this now and reception takes one tap when you arrive.
      </p>

      <form onSubmit={submit} className="mt-8 space-y-6" noValidate>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">ID type</legend>
          <div className="flex gap-2">
            {(['cnic', 'passport'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setKind(k)
                  setIdNumber('')
                }}
                aria-pressed={kind === k}
                className={cx('rounded-full px-4 py-2 text-sm font-semibold', kind === k ? 'bg-pine text-snow' : 'bg-snow')}
              >
                {k === 'cnic' ? 'CNIC (Pakistani)' : 'Passport'}
              </button>
            ))}
          </div>
        </fieldset>

        <Field
          label={kind === 'cnic' ? 'CNIC number' : 'Passport number'}
          error={touched && !idOk ? (kind === 'cnic' ? 'Enter all 13 digits, like 35202-1234567-1.' : 'Enter 6 to 9 letters and numbers.') : null}
        >
          <input
            className={inputCls}
            value={idNumber}
            inputMode={kind === 'cnic' ? 'numeric' : 'text'}
            placeholder={kind === 'cnic' ? '35202-1234567-1' : 'AB1234567'}
            onChange={(e) => setIdNumber(kind === 'cnic' ? formatCnic(e.target.value) : e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 9))}
          />
        </Field>

        <div>
          <span className="mb-1 block text-sm font-semibold">Photo of your ID</span>
          {preview ? (
            <div className="flex items-end gap-3">
              <img src={preview} alt="Your ID photo" className="h-40 rounded-2xl border border-line object-cover" />
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-snow px-3 py-2 text-sm font-semibold">
                <RotateCcw size={15} /> Retake
                <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
              </label>
            </div>
          ) : (
            <label
              className={cx(
                'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed bg-snow p-8 text-center',
                touched && !photo ? 'border-bad' : 'border-line',
              )}
            >
              <Camera className="text-pine" />
              <span className="font-semibold">Take a photo or choose a file</span>
              <span className="text-sm text-muted">The front side, with your name and number readable.</span>
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
          )}
          {!persist && <p className="mt-2 text-xs text-warn">This browser blocks saved files, so the photo is only kept until you close this page.</p>}
        </div>

        {coGuests.length > 0 && (
          <div className="space-y-3">
            <span className="block text-sm font-semibold">Who is travelling with you?</span>
            {coGuests.map((c, i) => (
              <input
                key={i}
                className={cx(inputCls, touched && c.trim().length < 2 && 'border-bad')}
                value={c}
                placeholder={`Guest ${i + 2} full name`}
                onChange={(e) => setCoGuests(coGuests.map((x, j) => (j === i ? e.target.value : x)))}
              />
            ))}
          </div>
        )}

        <Field label="Expected arrival time">
          <select className={inputCls} value={arrival} onChange={(e) => setArrival(e.target.value)}>
            {['12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00', 'Late night'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>

        <label className={cx('flex items-start gap-3 rounded-2xl bg-snow p-4 text-sm', touched && !consent && 'ring-2 ring-bad')}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 accent-pine" />
          <span>I agree the hotel keeps a copy of my ID for this stay. It is deleted after check-out.</span>
        </label>

        {error && <p className="rounded-2xl bg-bad/10 p-3 text-sm text-bad">{error}</p>}
        <Button type="submit" size="lg" variant="lantern" disabled={busy}>
          Submit check-in details
        </Button>
      </form>
    </div>
  )
}
