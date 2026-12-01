import { AlertTriangle, BedDouble, ClipboardList, Star } from 'lucide-react'
import { useMemo } from 'react'
import { addDays, todayKey } from '../../domain/dates'
import { addOnRevenue, overview, salesByDay, sourceMix } from '../../domain/owner'
import { formatPKR } from '../../domain/pricing'
import { useHotel, useNow } from '../../state/hotel'
import { Card, Stat } from '../../ui/kit'
import { RankBars, SalesBars, SourceMixBar } from './charts'

const ago = (ms: number) => {
  const m = Math.max(0, Math.round(ms / 60000))
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`
}

export function Overview() {
  const now = useNow(30_000)
  const today = todayKey(now)
  const s = useHotel((x) => x)
  const o = useMemo(() => overview(s, today), [s, today])
  const sales = useMemo(() => salesByDay(s, addDays(today, -29), 30), [s, today])
  const mix = useMemo(() => sourceMix(s, addDays(today, -29), 30), [s, today])
  const addOns = useMemo(() => addOnRevenue(s, addDays(today, -29), 30).filter((r) => r.total > 0), [s, today])
  const monthTotal = sales.reduce((t, d) => t + d.total, 0)
  const avgRating = s.feedback.length ? s.feedback.reduce((t, f) => t + f.rating, 0) / s.feedback.length : 0

  const feed = useMemo(() => {
    type E = { at: number; icon: typeof Star; text: string; tone?: string }
    const ev: E[] = []
    for (const x of s.orders) ev.push({ at: x.createdAt, icon: ClipboardList, text: `Room ${x.roomNumber} ordered ${x.lines.map((l) => `${l.qty} × ${l.name}`).join(', ')}` })
    for (const x of s.issues) ev.push({ at: x.at, icon: AlertTriangle, text: `Room ${x.roomNumber} reported: ${x.text}`, tone: x.resolvedAt ? undefined : 'text-bad' })
    for (const b of s.bookings) if (b.status !== 'held') ev.push({ at: b.createdAt, icon: BedDouble, text: `${b.guest.name} booked ${b.typeId} via ${b.source === 'website' ? 'the website' : b.source}` })
    for (const f of s.feedback) ev.push({ at: f.at, icon: Star, text: `${f.guestName} rated their stay ${f.rating}/5` })
    return ev.filter((e) => e.at <= now).sort((a, b) => b.at - a.at).slice(0, 8)
  }, [s, now])

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Total rooms" value={o.totalRooms} />
        <Stat label="Occupied now" value={o.occupied} hint={`${o.occupancyPct}% occupancy`} />
        <Stat label="Arrivals today" value={o.arrivalsToday} hint={`${o.departuresToday} leaving today`} />
        <Stat label="Today's income" value={formatPKR(o.incomeToday)} tone="lantern" />
        <Stat label="Guest rating" value={avgRating.toFixed(1)} hint={`${s.feedback.length} reviews`} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
        <Card className="p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-semibold">Sales, last 30 days</h2>
            <span className="tabular text-sm text-muted">{formatPKR(monthTotal)} in total</span>
          </div>
          <div className="mt-4">
            <SalesBars data={sales} />
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="text-xl font-semibold">Where bookings come from</h2>
          <p className="mb-4 text-sm text-muted">Bookings made in the last 30 days</p>
          <SourceMixBar mix={mix} />
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_2fr]">
        <Card className="p-5">
          <h2 className="mb-4 text-xl font-semibold">Extras sold</h2>
          {addOns.length ? <RankBars rows={addOns.map((a) => ({ label: a.name, value: a.total }))} /> : <p className="text-sm text-muted">No paid extras yet.</p>}
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Live activity</h2>
            <span className="text-sm text-muted">
              {o.openOrders} open order{o.openOrders === 1 ? '' : 's'}, {o.openIssues} open issue{o.openIssues === 1 ? '' : 's'}
            </span>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {feed.map((e, i) => (
              <li key={i} className="flex items-start gap-3 py-2.5 text-sm">
                <e.icon size={16} className={`mt-0.5 shrink-0 ${e.tone ?? 'text-pine'}`} />
                <span className="flex-1">{e.text}</span>
                <span className="shrink-0 text-xs text-muted">{ago(now - e.at)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
