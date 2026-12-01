import { Sparkles } from 'lucide-react'
import { completeHousekeeping } from '../../domain/checkout'
import { act, useHotel, useNow } from '../../state/hotel'
import { Button, EmptyState } from '../../ui/kit'

export function HousekeepingTab() {
  const now = useNow(30_000)
  const tasks = useHotel((s) => s.housekeeping)
  const open = tasks.filter((t) => !t.doneAt).sort((a, b) => a.createdAt - b.createdAt)
  const done = tasks.filter((t) => t.doneAt && now - t.doneAt < 24 * 3600_000).sort((a, b) => b.doneAt! - a.doneAt!)

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section>
        <h2 className="mb-3 text-xl font-semibold">To clean ({open.length})</h2>
        {open.length === 0 && <EmptyState title="Every room is clean" />}
        <ul className="space-y-2">
          {open.map((t) => (
            <li key={t.id} className="flex items-center gap-4 rounded-2xl bg-snow p-4">
              <div className="tabular font-display text-2xl font-semibold">{t.roomNumber}</div>
              <div className="flex-1 text-sm">
                <div className="font-semibold">{t.reason === 'checkout' ? 'Guest checked out' : 'Cleaning requested'}</div>
                <div className="text-muted">{Math.round((now - t.createdAt) / 60000)} min waiting</div>
              </div>
              <Button onClick={() => act((d) => completeHousekeeping(d, t.id, Date.now()))}>
                <Sparkles size={16} /> Mark clean
              </Button>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="mb-3 text-xl font-semibold">Cleaned today</h2>
        <ul className="space-y-2">
          {done.length === 0 && <li className="text-sm text-muted">Nothing yet today.</li>}
          {done.map((t) => (
            <li key={t.id} className="flex items-center justify-between rounded-2xl bg-snow/60 px-4 py-3 text-sm">
              <span className="tabular font-semibold">Room {t.roomNumber}</span>
              <span className="text-muted">{new Date(t.doneAt!).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
