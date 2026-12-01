import { useState } from 'react'
import { Link } from 'react-router'
import { formatDate } from '../../domain/dates'
import { completeHousekeeping } from '../../domain/checkout'
import { setRoomStatus } from '../../domain/owner'
import type { RoomStatus } from '../../domain/types'
import { act, useHotel } from '../../state/hotel'
import { Button, cx, Modal } from '../../ui/kit'
import { RoomQrCard } from '../desk/RoomQrCard'

export const ROOM_STYLE: Record<RoomStatus, { label: string; cls: string }> = {
  vacant: { label: 'Clean and free', cls: 'bg-snow border-ok/50' },
  occupied: { label: 'Guest in room', cls: 'bg-pine text-snow border-pine' },
  cleaning: { label: 'Needs cleaning', cls: 'bg-lantern/25 border-lantern' },
  maintenance: { label: 'Maintenance', cls: 'bg-slate/15 border-slate/30 text-slate/70' },
}

export function RoomsTab() {
  const rooms = useHotel((s) => s.rooms)
  const bookings = useHotel((s) => s.bookings)
  const types = useHotel((s) => s.roomTypes)
  const [open, setOpen] = useState<string | null>(null)
  const room = rooms.find((r) => r.number === open)
  const b = room ? bookings.find((x) => x.id === room.bookingId) : undefined

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Link to="/owner/add-room" className="rounded-full bg-pine px-4 py-2 text-sm font-semibold text-snow">
          Add a room
        </Link>
      </div>
      <ul className="mb-4 flex flex-wrap gap-4 text-sm">
        {(Object.keys(ROOM_STYLE) as RoomStatus[]).map((k) => (
          <li key={k} className="flex items-center gap-2">
            <span className={cx('size-4 rounded border-2', ROOM_STYLE[k].cls)} />
            {ROOM_STYLE[k].label} <span className="tabular text-muted">{rooms.filter((r) => r.status === k).length}</span>
          </li>
        ))}
      </ul>
      {[...new Set(rooms.map((r) => r.floor))].sort((a, b) => b - a).map((floor) => (
        <section key={floor} className="mb-5">
          <h2 className="mb-2 font-sans text-sm font-bold text-muted">Floor {floor}</h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-8">
            {rooms
              .filter((r) => r.floor === floor)
              .map((r) => {
                const g = bookings.find((x) => x.id === r.bookingId)
                return (
                  <button key={r.number} onClick={() => setOpen(r.number)} className={cx('rounded-2xl border-2 p-3 text-left', ROOM_STYLE[r.status].cls)}>
                    <div className="tabular font-display text-2xl font-semibold">{r.number}</div>
                    <div className="truncate text-xs opacity-80">{types.find((t) => t.id === r.typeId)?.name}</div>
                    <div className="mt-1 truncate text-xs font-semibold">{g ? g.guest.name : ROOM_STYLE[r.status].label}</div>
                  </button>
                )
              })}
          </div>
        </section>
      ))}

      <Modal open={!!room} onClose={() => setOpen(null)} title={room ? `Room ${room.number}` : ''}>
        {room && (
          <div className="space-y-4">
            <div className="text-sm">
              <div>
                {types.find((t) => t.id === room.typeId)?.name}, floor {room.floor}
              </div>
              <div className="font-semibold">{ROOM_STYLE[room.status].label}</div>
            </div>
            {b && (
              <div className="rounded-2xl bg-mist p-3 text-sm">
                <div className="font-semibold">{b.guest.name}</div>
                <div className="text-muted">
                  {formatDate(b.checkIn)} to {formatDate(b.checkOut)}, {b.guest.guests} guest{b.guest.guests > 1 ? 's' : ''}, {b.code}
                </div>
              </div>
            )}
            {room.status === 'occupied' && <RoomQrCard roomNumber={room.number} />}
            {room.status !== 'occupied' && (
              <div className="flex flex-wrap gap-2">
                {room.status !== 'vacant' && (
                  <Button
                    onClick={() =>
                      act((d) => {
                        const task = d.housekeeping.find((x) => x.roomNumber === room.number && !x.doneAt)
                        return task ? completeHousekeeping(d, task.id, Date.now()) : setRoomStatus(d, room.number, 'vacant')
                      })
                    }
                  >
                    Mark clean and free
                  </Button>
                )}
                {room.status !== 'maintenance' && (
                  <Button variant="ghost" onClick={() => act((d) => setRoomStatus(d, room.number, 'maintenance'))}>
                    Take out for maintenance
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
