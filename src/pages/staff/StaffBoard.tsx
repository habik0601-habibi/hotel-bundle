// Live order board for kitchen, housekeeping and front desk staff.

import { AlertTriangle, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { advanceOrder, assignOrder, cancelOrder, resolveIssue } from '../../domain/stay'
import type { Department, Order } from '../../domain/types'
import { act, useHotel, useNow } from '../../state/hotel'
import { Button, cx } from '../../ui/kit'

const DEPT: Record<Department, { label: string; cls: string }> = {
  kitchen: { label: 'Kitchen', cls: 'bg-lantern/25 text-walnut' },
  housekeeping: { label: 'Housekeeping', cls: 'bg-pine/10 text-pine' },
  maintenance: { label: 'Maintenance', cls: 'bg-slate/10 text-slate' },
  frontdesk: { label: 'Front desk', cls: 'bg-bad/10 text-bad' },
}
const ROLE_FOR: Record<Department, string> = { kitchen: 'kitchen', housekeeping: 'housekeeping', maintenance: 'maintenance', frontdesk: 'reception' }
const COLS: { status: Order['status']; title: string; next?: string }[] = [
  { status: 'new', title: 'New', next: 'Start' },
  { status: 'on_the_way', title: 'On the way', next: 'Delivered' },
  { status: 'delivered', title: 'Delivered' },
]

function beep() {
  try {
    const ctx = new AudioContext()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = 880
    o.connect(g)
    g.connect(ctx.destination)
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35)
    o.start()
    o.stop(ctx.currentTime + 0.4)
  } catch {
    /* audio blocked until the page is clicked */
  }
}

const ago = (ms: number) => {
  const m = Math.max(0, Math.floor(ms / 60000))
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ${m % 60} min ago`
}

export function StaffBoard() {
  const now = useNow(15_000)
  const orders = useHotel((s) => s.orders)
  const staff = useHotel((s) => s.staff)
  const issues = useHotel((s) => s.issues.filter((i) => !i.resolvedAt))
  const [filter, setFilter] = useState<Department | 'all'>('all')
  const [sound, setSound] = useState(true)
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  const seen = useRef<Set<string> | null>(null)

  // Alert on orders that arrive while the board is open.
  useEffect(() => {
    const ids = new Set(orders.filter((o) => o.status === 'new').map((o) => o.id))
    if (seen.current) {
      const added = [...ids].filter((id) => !seen.current!.has(id))
      if (added.length) {
        if (sound) beep()
        setFresh((f) => new Set([...f, ...added]))
        setTimeout(() => setFresh((f) => new Set([...f].filter((x) => !added.includes(x)))), 4000)
      }
    }
    seen.current = new Set([...(seen.current ?? []), ...ids])
  }, [orders, sound])

  const newCount = orders.filter((o) => o.status === 'new').length
  useEffect(() => {
    document.title = newCount ? `(${newCount}) Staff board — Aurora Heights` : 'Staff board — Aurora Heights'
    return () => {
      document.title = 'Aurora Heights Hotel — Murree'
    }
  }, [newCount])

  const columns = useMemo(() => {
    const visible = orders.filter((o) => (filter === 'all' || o.department === filter) && (o.status !== 'delivered' || now - o.updatedAt < 2 * 3600_000))
    return COLS.map((c) => ({ ...c, items: visible.filter((o) => o.status === c.status).sort((a, b) => (c.status === 'delivered' ? b.updatedAt - a.updatedAt : a.createdAt - b.createdAt)) }))
  }, [orders, filter, now])

  return (
    <div>
      {issues.length > 0 && (
        <div className="mb-4 space-y-2">
          {issues.map((i) => (
            <div key={i.id} className="flex items-center gap-3 rounded-2xl bg-bad/10 px-4 py-3 text-sm">
              <AlertTriangle size={18} className="shrink-0 text-bad" />
              <span className="flex-1">
                <b>Room {i.roomNumber}:</b> {i.text} <span className="text-muted">({ago(now - i.at)})</span>
              </span>
              <Button size="sm" variant="ghost" onClick={() => act((d) => resolveIssue(d, i.id, Date.now()))}>
                Mark fixed
              </Button>
            </div>
          ))}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(['all', 'kitchen', 'housekeeping', 'frontdesk', 'maintenance'] as const).map((d) => (
          <button key={d} onClick={() => setFilter(d)} className={cx('rounded-full px-4 py-2 text-sm font-semibold', filter === d ? 'bg-pine text-snow' : 'bg-snow')}>
            {d === 'all' ? 'All' : DEPT[d].label}
          </button>
        ))}
        <button onClick={() => setSound(!sound)} className="ml-auto flex items-center gap-1.5 rounded-full bg-snow px-3 py-2 text-sm font-semibold" aria-pressed={sound}>
          {sound ? <Volume2 size={16} /> : <VolumeX size={16} />} Sound {sound ? 'on' : 'off'}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {columns.map((c) => (
          <section key={c.status} className="rounded-3xl bg-mist-2/60 p-3">
            <h2 className="flex items-center justify-between px-1 pb-2 font-sans text-sm font-bold">
              {c.title}
              <span className="tabular rounded-full bg-snow px-2">{c.items.length}</span>
            </h2>
            <ul className="space-y-2">
              {c.items.length === 0 && <li className="rounded-2xl border border-dashed border-line p-4 text-center text-sm text-muted">Nothing here</li>}
              {c.items.map((o) => {
                const people = staff.filter((p) => p.onShift && (p.role === ROLE_FOR[o.department] || p.role === 'manager'))
                return (
                  <li
                    key={o.id}
                    className={cx('rounded-2xl bg-snow p-3 shadow-sm transition', fresh.has(o.id) && 'animate-pulse ring-4 ring-lantern')}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="tabular font-display text-2xl font-semibold">{o.roomNumber}</div>
                      <span className={cx('rounded-full px-2 py-0.5 text-xs font-semibold', DEPT[o.department].cls)}>{DEPT[o.department].label}</span>
                    </div>
                    <ul className="mt-1 text-sm">
                      {o.lines.map((l) => (
                        <li key={l.itemId}>
                          {l.qty} × {l.name}
                        </li>
                      ))}
                    </ul>
                    {o.note && <p className="mt-1 rounded-lg bg-mist px-2 py-1 text-xs">“{o.note}”</p>}
                    <div className="mt-2 flex items-center gap-2 text-xs text-muted">
                      <span className="flex-1">{ago(now - (c.status === 'delivered' ? o.updatedAt : o.createdAt))}</span>
                      {c.status !== 'delivered' ? (
                        <select
                          aria-label="Assign to"
                          className="max-w-32 rounded-lg border border-line bg-white px-2 py-1 text-xs"
                          value={o.staffId ?? ''}
                          onChange={(e) => act((d) => assignOrder(d, o.id, e.target.value || null))}
                        >
                          <option value="">Unassigned</option>
                          {people.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span>{staff.find((p) => p.id === o.staffId)?.name ?? ''}</span>
                      )}
                    </div>
                    {c.next && (
                      <Button size="sm" className="mt-2 w-full" variant={c.status === 'new' ? 'lantern' : 'primary'} onClick={() => act((d) => advanceOrder(d, o.id, Date.now(), o.status))}>
                        {c.next}
                      </Button>
                    )}
                    {c.next && (
                      <button className="mt-1 w-full text-xs text-muted underline hover:text-bad" onClick={() => act((d) => cancelOrder(d, o.id, Date.now()))}>
                        Cancel order
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
