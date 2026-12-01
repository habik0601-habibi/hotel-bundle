// What a guest sees after scanning the QR code in their room.

import { BellRing, Check, ChevronLeft, ConciergeBell, Copy, LogOut, Minus, Plus, Receipt, ShieldAlert, ShoppingBag, Sparkles, UtensilsCrossed, Wifi } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { formatPKR } from '../../domain/pricing'
import { placeOrder, reportIssue, roomByToken } from '../../domain/stay'
import type { MenuItem, Order } from '../../domain/types'
import { act, useHotel, useNow } from '../../state/hotel'
import { PhoneFrame } from '../../ui/chrome'
import { Badge, Button, cx, inputCls, type Tone } from '../../ui/kit'

type View = 'home' | 'free' | 'food' | 'wifi' | 'requests' | 'bill' | 'issue' | 'call'

const STATUS: Record<Order['status'], [string, Tone]> = { new: ['Received', 'warn'], on_the_way: ['On the way', 'lantern'], delivered: ['Delivered', 'ok'], cancelled: ['Cancelled', 'neutral'] }

const ago = (ms: number) => {
  const m = Math.max(0, Math.round(ms / 60000))
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`
}

function Header({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <div className="sticky top-0 z-10 flex items-center gap-2 bg-snow/95 px-4 py-3 backdrop-blur">
      {onBack && (
        <button onClick={onBack} className="-ml-2 rounded-full p-2 hover:bg-mist" aria-label="Back">
          <ChevronLeft size={20} />
        </button>
      )}
      <h1 className="text-xl font-semibold">{title}</h1>
    </div>
  )
}

export function StayPage() {
  const { token = '' } = useParams()
  const at = useHotel((s) => roomByToken(s, token))
  const settings = useHotel((s) => s.settings)
  const menu = useHotel((s) => s.menu)
  const stock = useHotel((s) => s.stock)
  const orders = useHotel((s) => (at ? s.orders.filter((o) => o.bookingId === at.booking.id).sort((a, b) => b.createdAt - a.createdAt) : []))
  const now = useNow(15_000)
  const [view, setView] = useState<View>('home')
  const [cart, setCart] = useState<Record<string, number>>({})
  const [note, setNote] = useState('')
  const [issue, setIssue] = useState('')
  const [toast, setToast] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const inStock = useMemo(() => {
    const m = new Map(stock.map((x) => [x.id, x.qty]))
    return (item: MenuItem) => !item.stockId || (m.get(item.stockId) ?? 0) > (cart[item.id] ?? 0)
  }, [stock, cart])

  if (!at) {
    return (
      <PhoneFrame>
        <div className="flex min-h-[70vh] flex-col items-center justify-center p-8 text-center">
          <ShieldAlert className="text-warn" size={40} />
          <h1 className="mt-3 text-2xl font-semibold">This room QR is no longer active.</h1>
          <p className="mt-2 text-muted">Please ask reception for your room's new code.</p>
        </div>
      </PhoneFrame>
    )
  }
  const { room, booking } = at
  const first = booking.guest.name.split(' ')[0]
  const cartLines = Object.entries(cart).filter(([, q]) => q > 0)
  const cartCount = cartLines.reduce((t, [, q]) => t + q, 0)
  const cartTotal = cartLines.reduce((t, [id, q]) => t + (menu.find((m) => m.id === id)?.price ?? 0) * q, 0)
  const open = orders.filter((o) => (o.status === 'new' || o.status === 'on_the_way')).length

  const flash = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2600)
  }

  const send = async (lines: { itemId: string; qty: number }[], n = note, msg = 'Request sent. Staff have been notified.') => {
    setError(null)
    const r = await act((d) => placeOrder(d, token, lines, n, Date.now()))
    if (r.ok) {
      setCart({})
      setNote('')
      setView('requests')
      flash(msg)
    } else {
      setError(
        r.reason === 'out-of-stock'
          ? 'Sorry, one of those items just ran out. Remove it and try again.'
          : r.reason === 'stale-token'
            ? 'This room QR is no longer active.'
            : 'Nothing to send yet.',
      )
    }
  }

  const add = (id: string, d: number) => setCart((c) => ({ ...c, [id]: Math.max(0, (c[id] ?? 0) + d) }))

  const itemList = (items: MenuItem[]) => (
    <ul className="divide-y divide-line px-4">
      {items.map((m) => {
        const q = cart[m.id] ?? 0
        const avail = inStock(m)
        return (
          <li key={m.id} className="flex items-center gap-3 py-3">
            <div className="flex-1">
              <div className={cx('font-semibold', !avail && q === 0 && 'text-muted')}>{m.name}</div>
              <div className="text-sm text-muted">{!avail && q === 0 ? 'Out of stock' : m.price ? formatPKR(m.price) : 'Free'}</div>
            </div>
            {q > 0 ? (
              <div className="flex items-center gap-1 rounded-full bg-mist p-1">
                <button className="grid size-8 place-items-center rounded-full bg-snow" onClick={() => add(m.id, -1)} aria-label={`One less ${m.name}`}>
                  <Minus size={14} />
                </button>
                <span className="tabular w-5 text-center font-semibold">{q}</span>
                <button className="grid size-8 place-items-center rounded-full bg-snow disabled:opacity-30" disabled={!avail} onClick={() => add(m.id, 1)} aria-label={`One more ${m.name}`}>
                  <Plus size={14} />
                </button>
              </div>
            ) : (
              <Button size="sm" variant="ghost" disabled={!avail} onClick={() => add(m.id, 1)}>
                Add
              </Button>
            )}
          </li>
        )
      })}
    </ul>
  )

  const cartBar =
    cartCount > 0 ? (
      <div className="sticky bottom-0 space-y-2 border-t border-line bg-snow p-4">
        <input className={inputCls} placeholder="Note for staff (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        {error && <p className="text-sm text-bad">{error}</p>}
        <Button size="lg" variant="lantern" className="w-full" onClick={() => send(cartLines.map(([itemId, qty]) => ({ itemId, qty })))}>
          <ShoppingBag size={18} /> Send {cartCount} item{cartCount > 1 ? 's' : ''}
          {cartTotal > 0 && `, ${formatPKR(cartTotal)}`}
        </Button>
      </div>
    ) : null

  const delivered = orders.filter((o) => o.status === 'delivered')
  const serviceTotal = delivered.reduce((t, o) => t + o.lines.reduce((u, l) => u + l.price * l.qty, 0), 0)

  let body: ReactNode
  switch (view) {
    case 'free':
      body = (
        <>
          <Header title="Free items" onBack={() => setView('home')} />
          {itemList(menu.filter((m) => m.category === 'free'))}
          {cartBar}
        </>
      )
      break
    case 'food':
      body = (
        <>
          <Header title="Order food" onBack={() => setView('home')} />
          <p className="px-4 text-sm text-muted">Added to your bill. Delivered in about 25 minutes.</p>
          <h2 className="px-4 pt-4 text-lg font-semibold">Food</h2>
          {itemList(menu.filter((m) => m.category === 'food'))}
          <h2 className="px-4 pt-4 text-lg font-semibold">Drinks</h2>
          {itemList(menu.filter((m) => m.category === 'drinks'))}
          {cartBar}
        </>
      )
      break
    case 'call':
      body = (
        <>
          <Header title="Call staff" onBack={() => setView('home')} />
          <div className="space-y-3 p-4">
            <p className="text-muted">Someone from the front desk will come to room {room.number}.</p>
            <textarea className={`${inputCls} min-h-24`} placeholder="What do you need? (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <Button size="lg" className="w-full" onClick={() => send([{ itemId: 'callstaff', qty: 1 }], note, 'Staff are on their way.')}>
              <BellRing size={18} /> Call staff to my room
            </Button>
          </div>
        </>
      )
      break
    case 'wifi':
      body = (
        <>
          <Header title="Free WiFi" onBack={() => setView('home')} />
          <div className="space-y-3 p-4">
            <div className="rounded-2xl bg-mist p-4">
              <div className="text-sm text-muted">Network</div>
              <div className="text-lg font-semibold">{settings.wifiName}</div>
              <div className="mt-3 text-sm text-muted">Password</div>
              <div className="tabular text-lg font-semibold">{settings.wifiPassword}</div>
            </div>
            <Button
              variant="ghost"
              onClick={() => {
                void navigator.clipboard?.writeText(settings.wifiPassword)
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copied' : 'Copy password'}
            </Button>
          </div>
        </>
      )
      break
    case 'requests':
      body = (
        <>
          <Header title="My requests" onBack={() => setView('home')} />
          <ul className="space-y-2 p-4">
            {orders.length === 0 && <li className="text-muted">Nothing requested yet.</li>}
            {orders.map((o) => {
              const [label, tone] = STATUS[o.status]
              return (
                <li key={o.id} className="rounded-2xl bg-mist p-3">
                  <div className="flex items-center justify-between">
                    <Badge tone={tone}>{label}</Badge>
                    <span className="text-xs text-muted">{ago(now - o.createdAt)}</span>
                  </div>
                  <div className="mt-1.5 text-sm">{o.lines.map((l) => `${l.qty} × ${l.name}`).join(', ')}</div>
                </li>
              )
            })}
          </ul>
        </>
      )
      break
    case 'bill':
      body = (
        <>
          <Header title="Running bill" onBack={() => setView('home')} />
          <div className="space-y-2 p-4 text-sm">
            {booking.quote.lines
              .filter((l) => !l.label.startsWith('Sales tax'))
              .map((l, i) => (
                <div key={i} className="flex justify-between">
                  <span className="text-muted">{l.label}</span>
                  <span className="tabular">{l.amount === 0 ? 'Free' : formatPKR(l.amount)}</span>
                </div>
              ))}
            {delivered
              .flatMap((o) => o.lines.filter((l) => l.price > 0))
              .map((l, i) => (
                <div key={`s${i}`} className="flex justify-between">
                  <span className="text-muted">
                    Room service, {l.name} × {l.qty}
                  </span>
                  <span className="tabular">{formatPKR(l.price * l.qty)}</span>
                </div>
              ))}
            <div className="flex justify-between border-t border-line pt-2 font-semibold">
              <span>So far, before tax</span>
              <span className="tabular">{formatPKR(booking.quote.subtotal + serviceTotal)}</span>
            </div>
            <p className="text-xs text-muted">Tax is added on your final invoice at check-out.</p>
            <Button className="mt-4 w-full" variant="ghost" onClick={() => send([{ itemId: 'checkoutreq', qty: 1 }], '', 'Reception knows you want to check out.')}>
              <LogOut size={16} /> Request check-out
            </Button>
          </div>
        </>
      )
      break
    case 'issue':
      body = (
        <>
          <Header title="Something not right?" onBack={() => setView('home')} />
          <div className="space-y-3 p-4">
            <p className="text-muted">Tell us and the manager will sort it out while you're still here. This goes privately to the hotel, not online.</p>
            <textarea className={`${inputCls} min-h-28`} value={issue} onChange={(e) => setIssue(e.target.value)} placeholder="For example: the heater isn't warming the room" />
            {error && <p className="text-sm text-bad">{error}</p>}
            <Button
              size="lg"
              className="w-full"
              disabled={!issue.trim()}
              onClick={async () => {
                const r = await act((d) => reportIssue(d, token, issue, Date.now()))
                if (r.ok) {
                  setIssue('')
                  setView('home')
                  flash('Sent to the manager. Thank you for telling us.')
                } else setError('Could not send. Please call reception.')
              }}
            >
              Send to the manager
            </Button>
          </div>
        </>
      )
      break
    default:
      body = (
        <div className="p-4">
          <div className="rounded-3xl bg-pine p-5 text-snow">
            <div className="text-sm text-snow/70">Aurora Heights Hotel</div>
            <h1 className="mt-1 text-3xl font-semibold">May I help you?</h1>
            <div className="mt-1 text-snow/80">
              Room {room.number}, hi {first}
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {(
              [
                ['free', 'Free items', 'Towels, water, toiletries', Sparkles],
                ['food', 'Order food', 'Karahi, chai and more', UtensilsCrossed],
                ['call', 'Call staff', 'Someone comes to you', ConciergeBell],
                ['wifi', 'Free WiFi', settings.wifiName, Wifi],
              ] as const
            ).map(([v, t, d, Icon]) => (
              <button key={v} onClick={() => (setError(null), setView(v))} className="rounded-3xl bg-mist p-4 text-left active:scale-[0.98]">
                <Icon className="text-pine" />
                <div className="mt-3 font-semibold">{t}</div>
                <div className="truncate text-xs text-muted">{d}</div>
              </button>
            ))}
          </div>
          <div className="mt-3 space-y-2">
            <button onClick={() => setView('requests')} className="flex w-full items-center justify-between rounded-2xl bg-snow p-4 ring-1 ring-line">
              <span className="flex items-center gap-2 font-semibold">
                <ShoppingBag size={18} className="text-pine" /> My requests
              </span>
              {open > 0 && <Badge tone="lantern">{open} in progress</Badge>}
            </button>
            <button onClick={() => setView('bill')} className="flex w-full items-center gap-2 rounded-2xl bg-snow p-4 font-semibold ring-1 ring-line">
              <Receipt size={18} className="text-pine" /> Running bill
            </button>
            <button onClick={() => (setError(null), setView('issue'))} className="flex w-full items-center gap-2 rounded-2xl bg-snow p-4 font-semibold ring-1 ring-line">
              <ShieldAlert size={18} className="text-warn" /> Something not right?
            </button>
          </div>
        </div>
      )
  }

  return (
    <PhoneFrame>
      <div className="relative min-h-full pb-6">
        {body}
        {toast && (
          <div role="status" className="fixed inset-x-4 bottom-6 z-20 mx-auto max-w-sm rounded-2xl bg-slate px-4 py-3 text-center text-sm font-semibold text-snow shadow-xl sm:absolute">
            {toast}
          </div>
        )}
      </div>
    </PhoneFrame>
  )
}
