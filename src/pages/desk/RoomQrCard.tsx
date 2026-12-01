import { ExternalLink, Printer, Wifi } from 'lucide-react'
import { useHotel } from '../../state/hotel'
import { QrCode } from '../../ui/chrome'
import { Button } from '../../ui/kit'

export const stayUrl = (token: string) => `${location.origin}/stay/${token}`

/** Print only one element: everything else is hidden while printing. */
export function printOnly(el: HTMLElement | null) {
  if (!el) return
  el.classList.add('print-area')
  document.body.classList.add('print-one')
  window.print()
  document.body.classList.remove('print-one')
  el.classList.remove('print-area')
}

export function RoomQrCard({ roomNumber }: { roomNumber: string }) {
  const room = useHotel((s) => s.rooms.find((r) => r.number === roomNumber))
  const guest = useHotel((s) => s.bookings.find((b) => b.id === room?.bookingId)?.guest.name)
  const wifi = useHotel((s) => s.settings)
  if (!room?.token) return <p className="text-muted">Room {roomNumber} has no active guest.</p>
  const url = stayUrl(room.token)
  return (
    <div>
      <div id={`qr-${roomNumber}`} className="mx-auto max-w-xs rounded-3xl border-2 border-pine bg-white p-6 text-center">
        <div className="font-display text-sm font-semibold text-pine">Aurora Heights Hotel</div>
        <div className="mt-1 font-display text-4xl font-semibold">Room {room.number}</div>
        {guest && <div className="text-sm text-muted">Welcome, {guest.split(' ')[0]}</div>}
        <QrCode value={url} size={200} className="mx-auto mt-4" />
        <p className="mt-3 text-sm font-semibold">Scan for room service, towels, staff and WiFi</p>
        <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted">
          <Wifi size={14} /> {wifi.wifiName} / {wifi.wifiPassword}
        </div>
      </div>
      <div className="no-print mt-4 flex flex-wrap justify-center gap-2">
        <Button variant="ghost" onClick={() => printOnly(document.getElementById(`qr-${roomNumber}`))}>
          <Printer size={16} /> Print room card
        </Button>
        <a href={`/stay/${room.token}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full bg-pine px-4 text-sm font-semibold text-snow">
          <ExternalLink size={16} /> Open guest view
        </a>
      </div>
    </div>
  )
}
