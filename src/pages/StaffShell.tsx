import { BedDouble, ClipboardList, ConciergeBell, LayoutDashboard } from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink } from 'react-router'
import { DemoBadge, RoleSwitcher } from '../ui/chrome'
import { cx } from '../ui/kit'
import { useHotel } from '../state/hotel'
import { Logo } from './Shell'

const LINKS = [
  { to: '/desk', label: 'Reception', icon: ConciergeBell },
  { to: '/staff', label: 'Staff board', icon: ClipboardList },
  { to: '/owner', label: 'Owner', icon: LayoutDashboard },
  { to: '/aurora', label: 'Website', icon: BedDouble },
]

export function StaffShell({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  const openOrders = useHotel((s) => s.orders.filter((o) => o.status === 'new').length)
  return (
    <div className="min-h-screen bg-mist">
      <header className="no-print sticky top-0 z-30 bg-pine text-snow">
        <div className="flex h-14 items-center gap-4 px-4">
          <Logo light />
          <nav className="ml-2 flex flex-1 gap-1 overflow-x-auto">
            {LINKS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/aurora'}
                className={({ isActive }) => cx('flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold', isActive && to !== '/aurora' ? 'bg-snow text-pine' : 'hover:bg-snow/10')}
              >
                <Icon size={16} />
                {label}
                {to === '/staff' && openOrders > 0 && <span className="tabular rounded-full bg-lantern px-1.5 text-xs text-slate">{openOrders}</span>}
              </NavLink>
            ))}
          </nav>
          <RoleSwitcher className="hidden sm:block" />
        </div>
      </header>
      <div className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
          {actions}
        </div>
        {children}
      </div>
      <DemoBadge />
    </div>
  )
}
