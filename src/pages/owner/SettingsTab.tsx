import { RotateCcw, Zap } from 'lucide-react'
import { useState } from 'react'
import { updatePrice, updateSettings } from '../../domain/owner'
import { placeOrder } from '../../domain/stay'
import { act, hotel, useHotel } from '../../state/hotel'
import { Button, Card, Field, inputCls, Modal } from '../../ui/kit'

/** A number box that saves on blur / Enter and shows when a value is rejected. */
function PriceInput({ value, onSave, label, suffix = 'Rs' }: { value: number; onSave: (n: number) => Promise<boolean>; label: string; suffix?: string }) {
  const [draft, setDraft] = useState<string | null>(null)
  const [bad, setBad] = useState(false)
  const commit = async () => {
    if (draft === null) return
    const ok = await onSave(Number(draft))
    setBad(!ok)
    if (ok) setDraft(null)
  }
  return (
    <label className="flex items-center gap-2">
      <span className="flex-1 text-sm">{label}</span>
      <span className="text-xs text-muted">{suffix}</span>
      <input
        className={`${inputCls} tabular w-28 py-1.5 text-right ${bad ? 'border-bad' : ''}`}
        inputMode="numeric"
        value={draft ?? String(value)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
    </label>
  )
}

export function SettingsTab() {
  const s = useHotel((x) => x)
  const [confirmReset, setConfirmReset] = useState(false)
  const [busyMsg, setBusyMsg] = useState<string | null>(null)
  const [wifiName, setWifiName] = useState<string | null>(null)
  const [wifiPass, setWifiPass] = useState<string | null>(null)
  const [promo, setPromo] = useState<string | null>(null)
  const [review, setReview] = useState<string | null>(null)

  const save = (patch: Parameters<typeof updateSettings>[1]) => act((d) => updateSettings(d, patch)).then((r) => r.ok)
  const price = (kind: 'room' | 'addon' | 'menu', id: string) => (n: number) => act((d) => updatePrice(d, kind, id, n)).then((r) => r.ok)

  const simulate = async () => {
    const n = await act((d) => {
      const rooms = d.rooms.filter((r) => r.status === 'occupied' && r.token)
      const items = d.menu.filter((m) => m.category === 'food' || m.category === 'drinks' || m.category === 'free')
      let placed = 0
      const count = 3 + Math.floor(Math.random() * 3)
      for (let i = 0; i < count && rooms.length; i++) {
        const room = rooms[Math.floor(Math.random() * rooms.length)]
        const item = items[Math.floor(Math.random() * items.length)]
        const r = placeOrder(d, room.token!, [{ itemId: item.id, qty: 1 + Math.floor(Math.random() * 2) }], '', Date.now() - i * 20_000)
        if (r.ok) placed++
      }
      return placed
    })
    setBusyMsg(`${n} new orders sent to the staff board.`)
    setTimeout(() => setBusyMsg(null), 3000)
  }

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card className="space-y-3 p-5">
        <h2 className="text-xl font-semibold">Room prices per night</h2>
        {s.roomTypes.map((t) => (
          <PriceInput key={t.id} label={t.name} value={t.nightly} onSave={price('room', t.id)} />
        ))}
        <h2 className="pt-3 text-xl font-semibold">Extras</h2>
        {s.addOns.map((a) => (
          <PriceInput key={a.id} label={`${a.name} (${a.unit === 'per-night' ? 'per night' : 'per stay'})`} value={a.price} onSave={price('addon', a.id)} />
        ))}
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="text-xl font-semibold">Room service menu</h2>
        {s.menu
          .filter((m) => m.category === 'food' || m.category === 'drinks')
          .map((m) => (
            <PriceInput key={m.id} label={m.name} value={m.price} onSave={price('menu', m.id)} />
          ))}
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-xl font-semibold">Tax, offers and reviews</h2>
        <PriceInput label="Sales tax (PRA)" suffix="%" value={Math.round(s.settings.taxRate * 100)} onSave={(n) => save({ taxRate: n / 100 })} />
        <PriceInput label="Book-direct discount" suffix="%" value={Math.round(s.settings.directDiscount * 100)} onSave={(n) => save({ directDiscount: n / 100 })} />
        <Field label="Promo codes" hint="Comma separated. Any of these gives the book-direct price at reception.">
          <input
            className={inputCls}
            value={promo ?? s.settings.promoCodes.join(', ')}
            onChange={(e) => setPromo(e.target.value)}
            onBlur={() => promo !== null && save({ promoCodes: promo.split(',') }).then(() => setPromo(null))}
          />
        </Field>
        <Field label="Google review link" hint="Shown to every guest after check-out.">
          <input
            className={inputCls}
            value={review ?? s.settings.googleReviewUrl}
            onChange={(e) => setReview(e.target.value)}
            onBlur={() => review !== null && save({ googleReviewUrl: review.trim() }).then(() => setReview(null))}
          />
        </Field>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-xl font-semibold">Guest WiFi</h2>
        <Field label="Network name">
          <input className={inputCls} value={wifiName ?? s.settings.wifiName} onChange={(e) => setWifiName(e.target.value)} onBlur={() => wifiName !== null && save({ wifiName }).then(() => setWifiName(null))} />
        </Field>
        <Field label="Password" hint="Shown on every room QR page.">
          <input className={inputCls} value={wifiPass ?? s.settings.wifiPassword} onChange={(e) => setWifiPass(e.target.value)} onBlur={() => wifiPass !== null && save({ wifiPassword: wifiPass }).then(() => setWifiPass(null))} />
        </Field>

        <div className="rounded-2xl bg-mist p-4">
          <h3 className="font-sans text-sm font-bold">Demo controls</h3>
          <p className="mt-1 text-sm text-muted">For presenting the project.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="lantern" onClick={simulate}>
              <Zap size={16} /> Simulate a busy hour
            </Button>
            <Button variant="ghost" onClick={() => setConfirmReset(true)}>
              <RotateCcw size={16} /> Reset demo data
            </Button>
          </div>
          {busyMsg && <p className="mt-2 text-sm font-semibold text-ok">{busyMsg}</p>}
        </div>
      </Card>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset all demo data?">
        <p className="text-sm text-muted">Every booking, order, invoice and setting goes back to the starting demo data. Uploaded ID photos stay in this browser until their bookings are gone.</p>
        <div className="mt-4 flex gap-2">
          <Button variant="danger" onClick={() => hotel.reset().then(() => setConfirmReset(false))}>
            Reset demo data
          </Button>
          <Button variant="ghost" onClick={() => setConfirmReset(false)}>
            Keep my data
          </Button>
        </div>
      </Modal>
    </div>
  )
}
