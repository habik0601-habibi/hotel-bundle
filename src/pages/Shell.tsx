import { Menu, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { DemoBadge, RoleSwitcher } from '../ui/chrome'
import { cx } from '../ui/kit'

export function Logo({ light }: { light?: boolean }) {
  return (
    <Link to="/aurora" className={cx('flex items-center gap-2.5', light ? 'text-snow' : 'text-pine')}>
      <svg viewBox="0 0 40 28" className="h-7 w-10" aria-hidden>
        <path d="M1 27 L12 10 L18 18 L26 4 L39 27 Z" fill="currentColor" />
        <path d="M23 9 L26 4 L29 9 Z" fill="#e3a23b" />
      </svg>
      <span className="leading-none">
        <span className="block font-display text-lg font-semibold">Aurora Heights</span>
        <span className="block text-[11px] tracking-wide opacity-70">Hotel, Murree</span>
      </span>
    </Link>
  )
}

const NAV = [
  { to: '/rooms/standard', label: 'Rooms', match: '/rooms' },
  { to: '/tours', label: '3D tours', match: '/tours' },
  { to: '/aurora#offers', label: 'Offers', match: '#offers' },
  { to: '/my-booking', label: 'My booking', match: '/my-booking' },
]

export function Shell({ children, overlay }: { children: ReactNode; overlay?: boolean }) {
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  return (
    <div className="min-h-screen">
      <header className={cx('no-print z-30', overlay ? 'absolute inset-x-0 top-0' : 'sticky top-0 border-b border-line bg-mist/85 backdrop-blur')}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo light={overlay} />
          <nav className={cx('hidden items-center gap-1 md:flex', overlay ? 'text-snow' : 'text-slate')}>
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={cx('rounded-full px-3 py-2 text-sm font-semibold hover:bg-current/10', loc.pathname.startsWith(n.match) && 'underline underline-offset-4')}
              >
                {n.label}
              </NavLink>
            ))}
            <Link to="/rooms/deluxe#dates" className="ml-2 rounded-full bg-lantern px-4 py-2 text-sm font-semibold text-slate hover:bg-lantern-2 hover:text-snow">
              Book direct
            </Link>
          </nav>
          <button className={cx('-mr-2 p-2 md:hidden', overlay ? 'text-snow' : 'text-slate')} onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X /> : <Menu />}
          </button>
        </div>
        {open && (
          <nav className="mx-4 mb-3 rounded-2xl bg-snow p-2 shadow-xl md:hidden">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-3 font-semibold text-slate hover:bg-mist">
                {n.label}
              </Link>
            ))}
            <Link to="/rooms/deluxe#dates" onClick={() => setOpen(false)} className="mt-1 block rounded-xl bg-lantern px-3 py-3 font-semibold text-slate">
              Book direct
            </Link>
          </nav>
        )}
      </header>
      <main>{children}</main>
      <footer className="no-print mt-24 bg-pine text-snow/85">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
          <div>
            <Logo light />
            <p className="mt-3 max-w-xs text-sm">Mall Road, Murree. A small hill hotel with eighteen rooms, a heated indoor pool and a fire in the lobby every night.</p>
          </div>
          <div className="text-sm">
            <div className="font-semibold text-snow">Stay with us</div>
            <ul className="mt-2 space-y-1.5">
              <li><Link to="/rooms/standard" className="hover:underline">Standard Room</Link></li>
              <li><Link to="/rooms/deluxe" className="hover:underline">Deluxe Room</Link></li>
              <li><Link to="/rooms/suite" className="hover:underline">Family Suite</Link></li>
              <li><Link to="/my-booking" className="hover:underline">Find my booking</Link></li>
            </ul>
          </div>
          <div className="text-sm">
            <div className="font-semibold text-snow">About this site</div>
            <p className="mt-2">A student demo project. The hotel is fictional and no payments are taken.</p>
            <Link to="/" className="mt-2 inline-block font-semibold text-lantern hover:underline">Runs on Hotel Bundle →</Link>
            <p className="mt-2 text-xs text-snow/60">Room, lobby and pool panoramas by Greg Zaal, Dario Barresi, Jenelle van Heerden and Oliksiy Yakovlyev via Poly Haven (CC0).</p>
            <RoleSwitcher className="mt-4 inline-block text-snow" />
          </div>
        </div>
      </footer>
      <DemoBadge />
    </div>
  )
}
