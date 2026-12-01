import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { cancelBooking, findBooking } from '../../domain/bookings'
import { formatDate } from '../../domain/dates'
import { act, hotel, useHotel } from '../../state/hotel'
import { Button, Card, Field, inputCls } from '../../ui/kit'

export function MyBookingPage() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [phone, setPhone] = useState('')
  const [foundId, setFoundId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const b = useHotel((s) => (foundId ? s.bookings.find((x) => x.id === foundId) : undefined))

  const search = (e: FormEvent) => {
    e.preventDefault()
    const found = findBooking(hotel.get(), code, phone)
    setConfirmCancel(false)
    if (found) {
      setFoundId(found.id)
      setError(null)
    } else {
      setFoundId(null)
      setError('No booking matches that code and mobile number. Check both and try again.')
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-4xl font-semibold">Find my booking</h1>
      <p className="mt-2 text-muted">Use the code from your confirmation (it starts with AH-) and the mobile number you booked with.</p>
      <form onSubmit={search} className="mt-6 space-y-4">
        <Field label="Booking code">
          <input className={`${inputCls} uppercase`} value={code} onChange={(e) => setCode(e.target.value)} placeholder="AH-XXXXXX" />
        </Field>
        <Field label="Mobile number">
          <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="0300 1234567" />
        </Field>
        <Button type="submit" size="lg">
          Find booking
        </Button>
      </form>
      {error && <p className="mt-4 rounded-2xl bg-bad/10 p-4 text-sm text-bad">{error}</p>}
      {b && (
        <Card className="mt-6 p-5">
          <div className="font-display text-xl font-semibold">{b.code}</div>
          <div className="text-sm text-muted">
            {formatDate(b.checkIn)} to {formatDate(b.checkOut)}, {b.guest.name}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={() => navigate(`/booking/${b.code}`)}>Open booking</Button>
            {b.status === 'confirmed' &&
              (confirmCancel ? (
                <Button variant="danger" onClick={() => act((d) => cancelBooking(d, b.id)).then(() => setConfirmCancel(false))}>
                  Yes, cancel booking
                </Button>
              ) : (
                <Button variant="ghost" onClick={() => setConfirmCancel(true)}>
                  Cancel booking
                </Button>
              ))}
            {b.status === 'cancelled' && <span className="self-center text-sm font-semibold text-bad">This booking is cancelled.</span>}
          </div>
        </Card>
      )}
      <p className="mt-10 text-sm text-muted">
        Changing dates? Cancel and <Link to="/rooms/deluxe#dates" className="underline">book again</Link>, or call reception.
      </p>
    </div>
  )
}
