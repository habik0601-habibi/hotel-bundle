import { NavLink, Route, Routes } from 'react-router'
import { useHotel } from '../../state/hotel'
import { cx } from '../../ui/kit'
import { AddRoomPage } from './AddRoomPage'
import { BookingsTab } from './BookingsTab'
import { HousekeepingTab } from './HousekeepingTab'
import { InboxTab, SalesTab, StaffTab, StockTab } from './MoreTabs'
import { Overview } from './Overview'
import { RoomsTab } from './RoomsTab'
import { SettingsTab } from './SettingsTab'

const TABS: { to: string; label: string }[] = [
  { to: '', label: 'Overview' },
  { to: 'rooms', label: 'Rooms' },
  { to: 'add-room', label: 'Add a room' },
  { to: 'bookings', label: 'Bookings' },
  { to: 'housekeeping', label: 'Housekeeping' },
  { to: 'stock', label: 'Stock' },
  { to: 'staff', label: 'Staff' },
  { to: 'sales', label: 'Sales' },
  { to: 'inbox', label: 'Inbox' },
  { to: 'settings', label: 'Settings' },
]

export function OwnerLayout() {
  const badges = useHotel((s) => ({
    housekeeping: s.housekeeping.filter((t) => !t.doneAt).length,
    inbox: s.issues.filter((i) => !i.resolvedAt).length,
    stock: s.stock.filter((x) => x.qty <= x.lowAt).length,
  }))
  return (
    <div className="grid gap-5 lg:grid-cols-[190px_1fr]">
      <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Owner sections">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={`/owner${t.to ? `/${t.to}` : ''}`}
            end={t.to === ''}
            className={({ isActive }) => cx('flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold', isActive ? 'bg-pine text-snow' : 'hover:bg-snow')}
          >
            {t.label}
            {(badges as Record<string, number>)[t.to] > 0 && <span className="tabular rounded-full bg-lantern px-1.5 text-xs text-slate">{(badges as Record<string, number>)[t.to]}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="min-w-0">
        <Routes>
          <Route index element={<Overview />} />
          <Route path="rooms" element={<RoomsTab />} />
          <Route path="add-room" element={<AddRoomPage />} />
          <Route path="bookings" element={<BookingsTab />} />
          <Route path="housekeeping" element={<HousekeepingTab />} />
          <Route path="stock" element={<StockTab />} />
          <Route path="staff" element={<StaffTab />} />
          <Route path="sales" element={<SalesTab />} />
          <Route path="inbox" element={<InboxTab />} />
          <Route path="settings" element={<SettingsTab />} />
          <Route path="*" element={<Overview />} />
        </Routes>
      </div>
    </div>
  )
}
