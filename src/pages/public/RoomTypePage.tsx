import { BedDouble, Maximize2, Mountain, Users } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { leftForRange } from '../../domain/availability'
import { nightsBetween, todayKey } from '../../domain/dates'
import { formatPKR, quoteStay } from '../../domain/pricing'
import type { RoomTypeId } from '../../domain/types'
import { useHotel, useNow } from '../../state/hotel'
import { useBookingDraft } from '../../state/session'
import { Calendar } from '../../ui/Calendar'
import { Button, Card, Stepper } from '../../ui/kit'
import { LazyTour } from '../../tour/LazyTour'
import type { SceneId } from '../../tour/scenes'
import { PriceBreakdown } from '../../ui/PriceBreakdown'
import { OfferCompare } from './OfferCompare'
import { PackageBuilder } from './PackageBuilder'

function RoomTourSlot({ typeId, onBook }: { typeId: RoomTypeId; onBook: () => void }) {
  return <LazyTour sceneId={typeId as SceneId} onBook={onBook} />
}

export function RoomTypePage() {
  const { typeId = 'deluxe' } = useParams()
  const navigate = useNavigate()
  const type = useHotel((s) => s.roomTypes.find((t) => t.id === typeId))
  const others = useHotel((s) => s.roomTypes.filter((t) => t.id !== typeId))
  const draft = useBookingDraft()
  const now = useNow(5_000)

  useEffect(() => {
    if (type && draft.typeId !== type.id) draft.set({ typeId: type.id, guests: Math.min(draft.guests, type.maxGuests) })
  }, [type, draft])

  const ready = !!(draft.checkIn && draft.checkOut)
  const quotes = useHotel((s) => {
    if (!type || !draft.checkIn || !draft.checkOut) return null
    const base = { typeId: type.id, checkIn: draft.checkIn, checkOut: draft.checkOut, addOnIds: draft.addOnIds }
    const d = quoteStay(s, { ...base, direct: true }, todayKey(now))
    const t = quoteStay(s, { ...base, direct: false }, todayKey(now))
    return d.ok && t.ok ? { direct: d.quote, third: t.quote } : null
  })
  const left = useHotel((s) => (type && draft.checkIn && draft.checkOut ? leftForRange(s, type.id, draft.checkIn, draft.checkOut, now) : null))
  const nights = draft.checkIn && draft.checkOut ? nightsBetween(draft.checkIn, draft.checkOut) : 0
  const scrollToDates = useMemo(() => () => document.getElementById('dates')?.scrollIntoView({ behavior: 'smooth' }), [])

  if (!type) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-20">
        <h1 className="text-3xl font-semibold">We couldn't find that room.</h1>
        <Link to="/" className="mt-4 inline-block underline">
          See all rooms
        </Link>
      </div>
    )
  }

  return (
    <div>
      <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <div className="overflow-hidden rounded-[28px] bg-pine">
          <RoomTourSlot typeId={type.id} onBook={scrollToDates} />
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <h1 className="text-4xl font-semibold sm:text-5xl">{type.name}</h1>
            <p className="mt-2 max-w-xl text-lg text-muted">{type.blurb}</p>
          </div>
          <div className="text-right">
            <div className="text-sm text-muted">From</div>
            <div className="tabular font-display text-3xl font-semibold text-pine">
              {formatPKR(type.nightly)} <span className="text-base font-normal text-muted">/ night</span>
            </div>
          </div>
        </div>
        <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <li className="flex items-center gap-1.5"><BedDouble size={16} className="text-pine" />{type.bed}</li>
          <li className="flex items-center gap-1.5"><Users size={16} className="text-pine" />Up to {type.maxGuests} guests</li>
          <li className="flex items-center gap-1.5"><Maximize2 size={16} className="text-pine" />{type.sizeM2} m²</li>
          <li className="flex items-center gap-1.5"><Mountain size={16} className="text-pine" />{type.view}</li>
        </ul>
        <ul className="mt-4 flex flex-wrap gap-2">
          {type.features.map((f) => (
            <li key={f} className="rounded-full bg-snow px-3 py-1 text-sm">{f}</li>
          ))}
        </ul>
      </section>

      <section id="dates" className="mx-auto mt-14 max-w-6xl scroll-mt-20 px-4 sm:px-6">
        <h2 className="text-3xl font-semibold">Pick your dates</h2>
        <p className="mt-1 text-muted">Live availability. No need to call.</p>
        <div className="mt-6 grid gap-8 lg:grid-cols-[1.05fr_1fr]">
          <div className="space-y-4">
            <Calendar typeId={type.id} value={{ checkIn: draft.checkIn, checkOut: draft.checkOut }} onChange={(r) => draft.set(r)} />
            <div className="flex items-center justify-between rounded-3xl border border-line bg-snow px-4 py-3">
              <span className="font-semibold">Guests</span>
              <Stepper label="guests" value={draft.guests} min={1} max={type.maxGuests} onChange={(guests) => draft.set({ guests })} />
            </div>
          </div>
          <div>
            <h3 className="text-2xl font-semibold">Build your stay</h3>
            <p className="mb-4 text-sm text-muted">Add what you want now, so it's ready when you arrive.</p>
            <PackageBuilder nights={nights} direct value={draft.addOnIds} onChange={(addOnIds) => draft.set({ addOnIds })} />
          </div>
        </div>

        {ready && quotes && (
          <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_380px]">
            <div>
              <h3 className="mb-3 text-2xl font-semibold">Why book direct</h3>
              <OfferCompare direct={quotes.direct} thirdParty={quotes.third} />
            </div>
            <Card className="p-5 lg:sticky lg:top-20 lg:self-start">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-semibold">Your stay</span>
                {left !== null && (
                  <span className={left <= 2 ? 'text-sm font-semibold text-warn' : 'text-sm text-muted'}>
                    {left === 0 ? 'Fully booked' : `${left} room${left > 1 ? 's' : ''} left`}
                  </span>
                )}
              </div>
              <PriceBreakdown lines={quotes.direct.lines} total={quotes.direct.total} />
              <Button size="lg" variant="lantern" className="mt-4 w-full" disabled={left === 0} onClick={() => navigate('/book')}>
                Continue to book
              </Button>
            </Card>
          </div>
        )}
        {!ready && <p className="mt-8 rounded-2xl bg-snow p-4 text-muted">Choose a check-in and check-out day to see your price.</p>}
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6">
        <h2 className="text-2xl font-semibold">Other rooms</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {others.map((o) => (
            <Link key={o.id} to={`/rooms/${o.id}`} className="rounded-3xl border border-line bg-snow p-5 hover:border-pine">
              <div className="font-display text-xl font-semibold">{o.name}</div>
              <div className="mt-1 text-sm text-muted">{o.bed}, up to {o.maxGuests} guests</div>
              <div className="tabular mt-3 font-semibold text-pine">{formatPKR(o.nightly)} / night</div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
