import { useState } from 'react'
import { leftForRange } from '../../domain/availability'
import { addDays, todayKey } from '../../domain/dates'
import { normalisePkPhone } from '../../domain/phone'
import { quoteStay } from '../../domain/pricing'
import { walkInAndCheckIn } from '../../domain/stay'
import type { PaymentMethod, RoomTypeId } from '../../domain/types'
import { act, useHotel, useNow } from '../../state/hotel'
import { Button, cx, Field, inputCls, Stepper } from '../../ui/kit'
import { PriceBreakdown } from '../../ui/PriceBreakdown'
import { RoomQrCard } from './RoomQrCard'

const PAY: PaymentMethod[] = ['cash', 'card', 'jazzcash', 'easypaisa']
const PAY_LABEL: Record<string, string> = { cash: 'Cash', card: 'Card', jazzcash: 'JazzCash', easypaisa: 'Easypaisa' }

export function WalkInForm() {
  const now = useNow(10_000)
  const today = todayKey(now)
  const types = useHotel((s) => s.roomTypes)
  const [typeId, setTypeId] = useState<RoomTypeId>('standard')
  const [nights, setNights] = useState(1)
  const [guests, setGuests] = useState(1)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [promo, setPromo] = useState('')
  const [pay, setPay] = useState<PaymentMethod>('cash')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const checkOut = addDays(today, nights)
  const type = types.find((t) => t.id === typeId)!
  const left = useHotel((s) => leftForRange(s, typeId, today, checkOut, now))
  const promoCodes = useHotel((s) => s.settings.promoCodes)
  const direct = promoCodes.includes(promo.trim().toUpperCase())
  const quote = useHotel((s) => quoteStay(s, { typeId, checkIn: today, checkOut, addOnIds: [], direct }, today))

  if (done) {
    return (
      <div className="space-y-4">
        <RoomQrCard roomNumber={done} />
        <Button variant="quiet" className="mx-auto block" onClick={() => (setDone(null), setName(''), setPhone(''), setPromo(''))}>
          New walk-in
        </Button>
      </div>
    )
  }

  const valid = name.trim().length >= 2 && normalisePkPhone(phone) !== null && left > 0

  const submit = async () => {
    setError(null)
    const r = await act((d) =>
      walkInAndCheckIn(d, { typeId, checkIn: today, checkOut, addOnIds: [], guest: { name: name.trim(), phone, guests }, source: 'desk', promo: promo || undefined }, pay, Date.now()),
    )
    if (r.ok) setDone(r.room.number)
    else setError({ 'sold-out': 'Sold out for those nights.', 'bad-promo': 'That promo code is not valid.', 'too-many-guests': 'Too many guests for this room.', 'no-clean-room': 'No clean room of this type. Mark one clean first.' }[r.reason as string] ?? r.reason)
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          {types.map((t) => (
            <button
              key={t.id}
              onClick={() => (setTypeId(t.id), setGuests(Math.min(guests, t.maxGuests)))}
              className={cx('rounded-2xl border-2 p-3 text-left text-sm', t.id === typeId ? 'border-pine bg-snow' : 'border-transparent bg-snow/60')}
            >
              <div className="font-semibold">{t.name}</div>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-2 text-sm font-semibold">Nights <Stepper label="nights" value={nights} min={1} max={14} onChange={setNights} /></div>
          <div className="flex items-center gap-2 text-sm font-semibold">Guests <Stepper label="guests" value={guests} min={1} max={type.maxGuests} onChange={setGuests} /></div>
        </div>
        <p className={cx('text-sm font-semibold', left > 0 ? 'text-ok' : 'text-bad')}>{left > 0 ? `${left} room${left > 1 ? 's' : ''} free for these nights` : 'Sold out for these nights'}</p>
        <Field label="Guest name">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Mobile number" error={phone && !normalisePkPhone(phone) ? 'Enter a Pakistani mobile number.' : null}>
          <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0300 1234567" />
        </Field>
        <Field label="Promo code (optional)" hint="DIRECT10 gives the book-direct price.">
          <input className={`${inputCls} uppercase`} value={promo} onChange={(e) => setPromo(e.target.value)} />
        </Field>
      </div>
      <div className="space-y-4">
        {quote.ok && <PriceBreakdown lines={quote.quote.lines} total={quote.quote.total} className="rounded-2xl bg-snow p-4" />}
        <div className="flex flex-wrap gap-2">
          {PAY.map((p) => (
            <button key={p} onClick={() => setPay(p)} className={cx('rounded-full px-4 py-2 text-sm font-semibold', pay === p ? 'bg-pine text-snow' : 'bg-snow')}>
              {PAY_LABEL[p]}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted">Demo — no money is charged.</p>
        {error && <p className="rounded-xl bg-bad/10 p-3 text-sm text-bad">{error}</p>}
        <Button size="lg" className="w-full" disabled={!valid} onClick={submit}>
          Book and check in
        </Button>
      </div>
    </div>
  )
}
