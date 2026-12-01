import { BadgeCheck, IdCard } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getImage } from '../../core/blobs'
import { formatDate } from '../../domain/dates'
import { checkIn, submitPrecheckin, suggestRoom } from '../../domain/stay'
import type { Booking } from '../../domain/types'
import { act, useHotel } from '../../state/hotel'
import { Badge, Button, Field, inputCls } from '../../ui/kit'
import { RoomQrCard } from './RoomQrCard'

const REASONS: Record<string, string> = {
  'not-arrival-day': 'This booking is not for today.',
  'no-clean-room': 'No clean room of this type is free. Mark a room clean in Housekeeping first.',
  'room-unavailable': 'That room is no longer free. Pick another.',
  'wrong-status': 'This booking is not waiting for check-in.',
  'not-found': 'Booking not found.',
}

export function CheckInPanel({ booking }: { booking: Booking }) {
  const type = useHotel((s) => s.roomTypes.find((t) => t.id === booking.typeId)!)
  const vacant = useHotel((s) => s.rooms.filter((r) => r.typeId === booking.typeId && r.status === 'vacant'))
  const suggested = useHotel((s) => suggestRoom(s, booking.typeId)?.number ?? '')
  const [room, setRoom] = useState('')
  const [idNumber, setIdNumber] = useState('')
  const [img, setImg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const chosen = room || suggested

  useEffect(() => {
    const key = booking.precheckin?.idImageKey
    if (!key) return
    let url: string | null = null
    void getImage(key).then((b) => b && setImg((url = URL.createObjectURL(b))))
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [booking.precheckin?.idImageKey])

  if (booking.status === 'checked_in' && booking.roomNumber) return <RoomQrCard roomNumber={booking.roomNumber} />

  const pre = booking.precheckin
  const go = async () => {
    setBusy(true)
    setError(null)
    const r = await act((d) => {
      if (!pre) {
        const p = submitPrecheckin(d, booking.id, { idKind: 'cnic', idNumber, coGuests: [], arrivalTime: 'Now', idImageKey: null }, Date.now())
        if (!p.ok) return p
      }
      return checkIn(d, booking.id, Date.now(), chosen || undefined)
    })
    setBusy(false)
    if (!r.ok) setError(r.reason === 'missing-id' ? 'Enter the guest’s CNIC or passport number.' : (REASONS[r.reason] ?? r.reason))
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-display text-2xl font-semibold">{booking.guest.name}</div>
          <div className="text-sm text-muted">
            {type.name}, {formatDate(booking.checkIn)} to {formatDate(booking.checkOut)}, {booking.guest.guests} guest{booking.guest.guests > 1 ? 's' : ''}
          </div>
          <div className="text-sm text-muted">
            {booking.code}, {booking.guest.phone}
          </div>
        </div>
        {pre ? (
          <Badge tone="ok">
            <BadgeCheck size={14} /> Checked in online
          </Badge>
        ) : (
          <Badge tone="warn">
            <IdCard size={14} /> Needs ID
          </Badge>
        )}
      </div>

      {pre ? (
        <div className="flex gap-4 rounded-2xl bg-mist p-3">
          {img ? <img src={img} alt="Guest ID" className="h-24 w-36 rounded-xl object-cover" /> : <div className="grid h-24 w-36 place-items-center rounded-xl bg-snow text-xs text-muted">No photo</div>}
          <div className="text-sm">
            <div>
              <span className="text-muted">{pre.idKind === 'cnic' ? 'CNIC' : 'Passport'}:</span> <span className="tabular font-semibold">{pre.idNumber}</span>
            </div>
            {pre.coGuests.length > 0 && <div className="mt-1"><span className="text-muted">With:</span> {pre.coGuests.join(', ')}</div>}
            <div className="mt-1"><span className="text-muted">Arriving:</span> {pre.arrivalTime}</div>
          </div>
        </div>
      ) : (
        <Field label="CNIC or passport number" hint="Check the original ID card before checking in.">
          <input className={inputCls} value={idNumber} onChange={(e) => setIdNumber(e.target.value)} placeholder="35202-1234567-1" />
        </Field>
      )}

      <Field label="Room">
        <select className={inputCls} value={chosen} onChange={(e) => setRoom(e.target.value)}>
          {vacant.length === 0 && <option value="">No clean {type.name.toLowerCase()} free</option>}
          {vacant.map((r) => (
            <option key={r.number} value={r.number}>
              Room {r.number}, floor {r.floor}
              {r.number === suggested ? ' (suggested)' : ''}
            </option>
          ))}
        </select>
      </Field>

      {error && <p className="rounded-xl bg-bad/10 p-3 text-sm text-bad">{error}</p>}
      <Button size="lg" className="w-full" onClick={go} disabled={busy || !chosen || (!pre && !idNumber.trim())}>
        Check in to room {chosen || '—'}
      </Button>
    </div>
  )
}
