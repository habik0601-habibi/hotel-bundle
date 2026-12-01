// Owner tabs: stock, staff, daily sales report, guest inbox.

import { AlertTriangle, CheckCircle2, Printer, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import { fromKey, toKey, todayKey } from '../../domain/dates'
import { adjustStock, tasksDoneToday, toggleShift } from '../../domain/owner'
import { formatPKR } from '../../domain/pricing'
import { resolveIssue } from '../../domain/stay'
import type { PaymentMethod } from '../../domain/types'
import { act, useHotel, useNow } from '../../state/hotel'
import { Badge, Button, Card, cx, inputCls, Toggle } from '../../ui/kit'
import { printOnly } from '../desk/RoomQrCard'

export function StockTab() {
  const stock = useHotel((s) => s.stock)
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-snow">
      <table className="w-full text-sm">
        <thead className="text-left text-muted">
          <tr className="border-b border-line">
            <th className="px-4 py-3 font-semibold">Item</th>
            <th className="px-4 py-3 font-semibold">In stock</th>
            <th className="px-4 py-3 font-semibold">Status</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody>
          {stock.map((st) => {
            const low = st.qty <= st.lowAt
            return (
              <tr key={st.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3 font-semibold">{st.name}</td>
                <td className="tabular px-4 py-3">
                  {st.qty} {st.unit}
                </td>
                <td className="px-4 py-3">
                  {st.qty === 0 ? <Badge tone="bad">Out of stock</Badge> : low ? <Badge tone="warn">Low, reorder soon</Badge> : <Badge tone="ok">OK</Badge>}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" disabled={st.qty === 0} onClick={() => act((d) => adjustStock(d, st.id, -1))} aria-label={`Remove one ${st.name}`}>
                      −1
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => act((d) => adjustStock(d, st.id, 1))} aria-label={`Add one ${st.name}`}>
                      +1
                    </Button>
                    <Button size="sm" onClick={() => act((d) => adjustStock(d, st.id, 10))}>
                      Restock +10
                    </Button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="border-t border-line px-4 py-3 text-xs text-muted">Free items ordered from room QR codes are taken out of stock automatically.</p>
    </div>
  )
}

const ROLE_NAME = { reception: 'Reception', kitchen: 'Kitchen', housekeeping: 'Housekeeping', maintenance: 'Maintenance', manager: 'Manager' }

export function StaffTab() {
  const now = useNow(30_000)
  const today = todayKey(now)
  const staff = useHotel((s) => s.staff)
  const done = useHotel((s) => Object.fromEntries(s.staff.map((p) => [p.id, tasksDoneToday(s, p.id, today)])))
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {staff.map((p) => (
        <Card key={p.id} className={cx('flex items-center gap-3 p-4', !p.onShift && 'opacity-60')}>
          <div className="grid size-11 shrink-0 place-items-center rounded-full bg-pine font-semibold text-snow">
            {p.name
              .split(' ')
              .map((w) => w[0])
              .join('')}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold">{p.name}</div>
            <div className="text-sm text-muted">
              {ROLE_NAME[p.role]}, {done[p.id]} task{done[p.id] === 1 ? '' : 's'} done today
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 text-xs text-muted">
            <Toggle label={`${p.name} on shift`} on={p.onShift} onChange={() => act((d) => toggleShift(d, p.id))} />
            {p.onShift ? 'On shift' : 'Off'}
          </div>
        </Card>
      ))}
    </div>
  )
}

const PAY_LABEL: Record<PaymentMethod, string> = { cash: 'Cash', card: 'Card', jazzcash: 'JazzCash', easypaisa: 'Easypaisa', 'pay-at-hotel': 'Pay at hotel' }

export function SalesTab() {
  const now = useNow(60_000)
  const [date, setDate] = useState(todayKey(now))
  const invoices = useHotel((s) => s.invoices)
  const addOnNames = useHotel((s) => s.addOns.map((a) => a.name))
  const r = useMemo(() => {
    const day = invoices.filter((i) => i.paidAt && toKey(new Date(i.paidAt)) === date)
    const sum = { rooms: 0, addOns: 0, service: 0, discount: 0, tax: 0, total: 0 }
    const methods: Partial<Record<PaymentMethod, number>> = {}
    for (const inv of day) {
      for (const l of inv.lines) {
        if (l.label.startsWith('Sales tax')) sum.tax += l.amount
        else if (l.amount < 0) sum.discount += l.amount
        else if (l.label.startsWith('Room service')) sum.service += l.amount
        else if (addOnNames.some((n) => l.label.startsWith(n))) sum.addOns += l.amount
        else sum.rooms += l.amount
      }
      sum.total += inv.total
      const m = inv.paidWith ?? 'cash'
      methods[m] = (methods[m] ?? 0) + inv.total
    }
    return { day, sum, methods }
  }, [invoices, date, addOnNames])

  return (
    <div>
      <div className="no-print mb-4 flex flex-wrap items-center gap-3">
        <input type="date" className={`${inputCls} w-auto`} value={date} max={todayKey(now)} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Report date" />
        <Button variant="ghost" onClick={() => printOnly(document.getElementById('sales-report'))}>
          <Printer size={16} /> Print report
        </Button>
      </div>
      <Card className="p-5">
        <div id="sales-report" className="bg-snow p-1">
          <h2 className="text-2xl font-semibold">Daily sales, {fromKey(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h2>
          <p className="text-sm text-muted">
            {r.day.length} paid invoice{r.day.length === 1 ? '' : 's'}
          </p>
          <div className="mt-5 grid gap-6 md:grid-cols-2">
            <dl className="space-y-2 text-sm">
              {(
                [
                  ['Room nights', r.sum.rooms],
                  ['Extras (add-ons)', r.sum.addOns],
                  ['Room service', r.sum.service],
                  ['Discounts', r.sum.discount],
                  ['Sales tax collected', r.sum.tax],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <dt className="text-muted">{k}</dt>
                  <dd className="tabular">{formatPKR(v)}</dd>
                </div>
              ))}
              <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
                <dt>Total taken</dt>
                <dd className="tabular font-display text-2xl">{formatPKR(r.sum.total)}</dd>
              </div>
            </dl>
            <div>
              <h3 className="mb-2 font-sans text-sm font-bold text-muted">By payment method</h3>
              <ul className="space-y-1.5 text-sm">
                {Object.entries(r.methods).length === 0 && <li className="text-muted">No payments on this day.</li>}
                {Object.entries(r.methods).map(([m, v]) => (
                  <li key={m} className="flex justify-between">
                    <span>{PAY_LABEL[m as PaymentMethod]}</span>
                    <span className="tabular font-semibold">{formatPKR(v!)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          {r.day.length > 0 && (
            <table className="mt-6 w-full text-sm">
              <thead className="text-left text-muted">
                <tr className="border-b border-line">
                  <th className="py-2 font-semibold">Invoice</th>
                  <th className="py-2 font-semibold">Paid</th>
                  <th className="py-2 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {r.day.map((i) => (
                  <tr key={i.id} className="border-b border-line last:border-0">
                    <td className="tabular py-1.5">{i.number}</td>
                    <td className="py-1.5">{PAY_LABEL[i.paidWith ?? 'cash']}</td>
                    <td className="tabular py-1.5 text-right">{formatPKR(i.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  )
}

export function InboxTab() {
  const now = useNow(30_000)
  const feedback = useHotel((s) => [...s.feedback].sort((a, b) => b.at - a.at))
  const issues = useHotel((s) => [...s.issues].sort((a, b) => Number(!!a.resolvedAt) - Number(!!b.resolvedAt) || b.at - a.at))
  const avg = feedback.length ? feedback.reduce((t, f) => t + f.rating, 0) / feedback.length : 0
  const when = (t: number) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <section>
        <h2 className="text-xl font-semibold">Issues reported during stays</h2>
        <p className="mb-3 text-sm text-muted">From the "Something not right?" button on room QR pages. Fix them before the guest leaves.</p>
        <ul className="space-y-2">
          {issues.map((i) => (
            <li key={i.id} className={cx('flex items-start gap-3 rounded-2xl p-4', i.resolvedAt ? 'bg-snow/60' : 'bg-snow ring-2 ring-bad/30')}>
              {i.resolvedAt ? <CheckCircle2 size={18} className="mt-0.5 text-ok" /> : <AlertTriangle size={18} className="mt-0.5 text-bad" />}
              <div className="flex-1 text-sm">
                <div>
                  <b>Room {i.roomNumber}:</b> {i.text}
                </div>
                <div className="text-xs text-muted">
                  {when(i.at)}
                  {i.resolvedAt ? `, fixed ${Math.round((i.resolvedAt - i.at) / 60000)} min later` : `, open for ${Math.round((now - i.at) / 60000)} min`}
                </div>
              </div>
              {!i.resolvedAt && (
                <Button size="sm" onClick={() => act((d) => resolveIssue(d, i.id, Date.now()))}>
                  Mark fixed
                </Button>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-semibold">Guest feedback</h2>
          <span className="flex items-center gap-1 text-sm font-semibold">
            <Star size={16} className="fill-lantern text-lantern" /> {avg.toFixed(1)} from {feedback.length}
          </span>
        </div>
        <p className="mb-3 text-sm text-muted">Every guest is also invited to review on Google, whatever they rate.</p>
        <ul className="space-y-2">
          {feedback.map((f) => (
            <li key={f.id} className="rounded-2xl bg-snow p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{f.guestName}</span>
                <span className="flex" aria-label={`${f.rating} out of 5`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} size={14} className={n <= f.rating ? 'fill-lantern text-lantern' : 'text-slate/20'} />
                  ))}
                </span>
              </div>
              {f.comment && <p className="mt-1">{f.comment}</p>}
              <div className="mt-1 text-xs text-muted">{when(f.at)}</div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
