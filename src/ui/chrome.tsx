// Demo chrome: the "Demo project" badge, the role switcher, the PIN gate,
// a phone frame for the guest's view, and QR rendering.

import QRCode from 'qrcode'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { lockAll, ROLE_LABEL, unlockRole, useUnlocked, type Role } from '../state/session'
import { Button, inputCls } from './kit'

export function DemoBadge() {
  return (
    <div className="no-print pointer-events-none fixed bottom-3 left-3 z-40 rounded-full bg-slate/85 px-3 py-1 text-xs font-semibold text-snow shadow-lg backdrop-blur">
      Demo project, fictional hotel
    </div>
  )
}

const ROLE_HOME: Record<Role, string> = { guest: '/aurora', reception: '/desk', staff: '/staff', owner: '/owner' }

export function RoleSwitcher({ className }: { className?: string }) {
  return (
    <details className={`group relative ${className ?? ''}`}>
      <summary className="cursor-pointer list-none rounded-full border border-current/20 px-3 py-1.5 text-sm font-semibold">Demo — switch role</summary>
      <div className="absolute right-0 bottom-full z-50 mb-2 w-52 rounded-2xl border border-line bg-snow p-2 text-slate shadow-xl">
        {(Object.keys(ROLE_HOME) as Role[]).map((r) => (
          <Link key={r} to={ROLE_HOME[r]} className="block rounded-xl px-3 py-2 text-sm font-medium hover:bg-mist">
            {ROLE_LABEL[r]} view
          </Link>
        ))}
        <button onClick={lockAll} className="mt-1 block w-full rounded-xl px-3 py-2 text-left text-sm text-muted hover:bg-mist">
          Lock staff screens
        </button>
      </div>
    </details>
  )
}

export function PinGate({ role, children }: { role: Role; children: ReactNode }) {
  const ok = useUnlocked(role)
  const [pin, setPin] = useState('')
  const [err, setErr] = useState(false)
  if (ok) return <>{children}</>
  return (
    <div className="flex min-h-screen items-center justify-center bg-pine p-6">
      <form
        className="w-full max-w-sm rounded-3xl bg-snow p-6"
        onSubmit={(e) => {
          e.preventDefault()
          if (!unlockRole(role, pin)) {
            setErr(true)
            setPin('')
          }
        }}
      >
        <h1 className="text-2xl font-semibold">{ROLE_LABEL[role]} screen</h1>
        <p className="mt-1 text-sm text-muted">Enter the staff PIN to continue. In this demo the PIN is {role === 'owner' ? '0000' : '1234'}.</p>
        <input
          autoFocus
          inputMode="numeric"
          aria-label="PIN"
          value={pin}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
            setErr(false)
          }}
          className={`${inputCls} mt-4 text-center text-2xl tracking-[0.5em]`}
        />
        {err && <p className="mt-2 text-sm text-bad">That PIN is not right. Try again.</p>}
        <Button type="submit" className="mt-4 w-full" size="lg" disabled={pin.length < 4}>
          Unlock
        </Button>
        <Link to="/aurora" className="mt-3 block text-center text-sm text-muted underline">
          Back to the hotel website
        </Link>
      </form>
    </div>
  )
}

/** Shows children inside a phone outline on wide screens; plain on phones. */
export function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-mist-2 sm:flex sm:items-center sm:justify-center sm:py-8">
      <div className="relative min-h-screen bg-snow sm:min-h-0 sm:h-[820px] sm:w-[400px] sm:overflow-hidden sm:rounded-[44px] sm:border-[10px] sm:border-slate sm:shadow-2xl">
        <div className="absolute top-2 left-1/2 z-10 hidden h-6 w-28 -translate-x-1/2 rounded-full bg-slate sm:block" />
        <div className="h-full overflow-y-auto sm:pt-8">{children}</div>
      </div>
    </div>
  )
}

export function QrCode({ value, size = 180, className }: { value: string; size?: number; className?: string }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    QRCode.toDataURL(value, { width: size * 2, margin: 1, color: { dark: '#1e3a2f', light: '#ffffff' } }).then((u) => live && setSrc(u))
    return () => {
      live = false
    }
  }, [value, size])
  return src ? (
    <img src={src} width={size} height={size} alt={`QR code: ${value}`} className={className} />
  ) : (
    <div style={{ width: size, height: size }} className={`animate-pulse rounded-lg bg-mist ${className ?? ''}`} />
  )
}
