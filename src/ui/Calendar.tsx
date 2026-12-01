// Live availability calendar for one room type. Nights with no rooms left
// are struck through; they can still be a check-out day (you don't sleep
// there that night). Re-renders when another tab books.

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { availabilityRange, canBook } from '../domain/availability'
import { addDays, eachNight, fromKey, toKey, todayKey } from '../domain/dates'
import { MAX_NIGHTS } from '../domain/pricing'
import type { DateKey, RoomTypeId } from '../domain/types'
import { hotel, useHotel, useNow } from '../state/hotel'
import { cx } from './kit'

export interface Range {
  checkIn: DateKey | null
  checkOut: DateKey | null
}

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function monthStart(k: DateKey) {
  const d = fromKey(k)
  return toKey(new Date(d.getFullYear(), d.getMonth(), 1))
}

export function Calendar({ typeId, value, onChange }: { typeId: RoomTypeId; value: Range; onChange: (r: Range) => void }) {
  const now = useNow(30_000)
  const today = todayKey(now)
  const [month, setMonth] = useState(() => monthStart(value.checkIn ?? today))
  const [hint, setHint] = useState<string | null>(null)

  const first = fromKey(month)
  const lead = (first.getDay() + 6) % 7 // Monday-first offset
  const gridStart = addDays(month, -lead)
  const days = useHotel((s) => availabilityRange(s, typeId, gridStart, 42, now))
  const left = useMemo(() => new Map(days.map((d) => [d.date, d.left])), [days])
  const monthIdx = first.getMonth()
  const canGoBack = month > monthStart(today)

  const pick = (k: DateKey) => {
    setHint(null)
    const { checkIn, checkOut } = value
    if (checkIn && !checkOut && k > checkIn) {
      const nights = eachNight(checkIn, k)
      if (nights.length > MAX_NIGHTS) return setHint(`Stays can be up to ${MAX_NIGHTS} nights.`)
      if (!canBook(hotel.get(), typeId, checkIn, k, Date.now())) return setHint('A night in that range is fully booked. Pick other dates.')
      return onChange({ checkIn, checkOut: k })
    }
    if ((left.get(k) ?? 0) < 1) return setHint('No rooms left that night. Pick another check-in day.')
    onChange({ checkIn: k, checkOut: null })
  }

  const inRange = (k: DateKey) => value.checkIn && value.checkOut && k > value.checkIn && k < value.checkOut

  return (
    <div className="rounded-3xl border border-line bg-snow p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <button
          onClick={() => setMonth(monthStart(addDays(month, -1)))}
          disabled={!canGoBack}
          className="rounded-full p-2 hover:bg-mist disabled:opacity-25"
          aria-label="Previous month"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="font-display text-lg font-semibold">{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</div>
        <button onClick={() => setMonth(monthStart(addDays(month, 32)))} className="rounded-full p-2 hover:bg-mist" aria-label="Next month">
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">
        {WEEK.map((w) => (
          <div key={w} className="py-1">
            {w}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map(({ date, left: n }) => {
          const d = fromKey(date)
          const outside = d.getMonth() !== monthIdx
          const past = date < today
          const full = n < 1
          const isIn = date === value.checkIn
          const isOut = date === value.checkOut
          const asCheckout = !!value.checkIn && !value.checkOut && date > value.checkIn
          const disabled = past || (full && !asCheckout)
          return (
            <button
              key={date}
              type="button"
              disabled={disabled}
              onClick={() => pick(date)}
              aria-label={`${d.toDateString()}${full ? ', fully booked' : `, ${n} rooms left`}`}
              aria-pressed={isIn || isOut}
              className={cx(
                'relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition-colors',
                outside && 'opacity-40',
                past && 'text-slate/30',
                !past && full && 'text-slate/40 line-through decoration-bad/60',
                !disabled && !isIn && !isOut && 'hover:bg-mist',
                inRange(date) && 'bg-pine/10',
                (isIn || isOut) && 'bg-pine font-semibold text-snow',
              )}
            >
              <span className="tabular">{d.getDate()}</span>
              {!past && !full && !outside && n <= 2 && !(isIn || isOut) && <span className="text-[10px] leading-none text-warn">{n} left</span>}
            </button>
          )
        })}
      </div>
      <p className={cx('mt-3 min-h-5 text-sm', hint ? 'text-bad' : 'text-muted')} role="status">
        {hint ?? (value.checkIn && !value.checkOut ? 'Now pick your check-out day.' : 'Struck-through nights are fully booked.')}
      </p>
    </div>
  )
}

