import { CheckCircle2, MessageCircle, Printer } from 'lucide-react'
import { formatDate } from '../../domain/dates'
import { amountDue, normalisePkPhone, payInvoice, whatsappLink } from '../../domain/checkout'
import { formatPKR } from '../../domain/pricing'
import type { PaymentMethod } from '../../domain/types'
import { act, hotel, useHotel } from '../../state/hotel'
import { Badge, Button, cx } from '../../ui/kit'
import { printOnly } from './RoomQrCard'

const METHODS: [PaymentMethod, string][] = [
  ['cash', 'Cash'],
  ['card', 'Card'],
  ['jazzcash', 'JazzCash'],
  ['easypaisa', 'Easypaisa'],
]
const LABEL: Record<string, string> = Object.fromEntries([...METHODS, ['pay-at-hotel', 'Pay at hotel']])

export function InvoiceView({ invoiceId }: { invoiceId: string }) {
  const inv = useHotel((s) => s.invoices.find((i) => i.id === invoiceId))
  const b = useHotel((s) => s.bookings.find((x) => x.id === inv?.bookingId))
  const hotelName = useHotel((s) => s.settings.hotelName)
  if (!inv || !b) return null
  const phoneOk = normalisePkPhone(b.guest.phone) !== null
  const sendWhatsApp = () => {
    const link = whatsappLink(b.guest.phone, inv, hotel.get(), location.origin)
    if (link) window.open(link, '_blank', 'noopener')
  }

  return (
    <div>
      <div id={`inv-${inv.id}`} className="rounded-2xl border border-line bg-white p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="font-display text-xl font-semibold">{hotelName}</div>
            <div className="text-xs text-muted">Mall Road, Murree. NTN 0000000-0 (demo)</div>
          </div>
          <div className="text-right">
            <div className="font-semibold">Tax invoice</div>
            <div className="tabular text-sm text-muted">{inv.number}</div>
            <div className="text-xs text-muted">{new Date(inv.issuedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</div>
          </div>
        </div>
        <div className="mt-4 rounded-xl bg-mist px-3 py-2 text-sm">
          <b>{b.guest.name}</b>, room {b.roomNumber}, {formatDate(b.checkIn)} to {formatDate(b.checkOut)}
        </div>
        <ul className="mt-4 space-y-1.5 text-sm">
          {inv.lines.map((l, i) => (
            <li key={i} className="flex justify-between gap-4">
              <span className="text-muted">{l.label}</span>
              <span className={cx('tabular', l.amount < 0 && 'text-ok')}>{l.amount === 0 ? 'Free' : formatPKR(l.amount)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
          <span className="font-semibold">Total</span>
          <span className="tabular font-display text-3xl font-semibold">{formatPKR(inv.total)}</span>
        </div>
        {inv.prepaid > 0 && (
          <div className="mt-2 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted">Paid at booking ({LABEL[b.payment ?? 'card']})</span>
              <span className="tabular text-ok">-{formatPKR(inv.prepaid)}</span>
            </div>
            <div className="flex justify-between font-semibold">
              <span>Amount due at check-out</span>
              <span className="tabular">{formatPKR(amountDue(inv))}</span>
            </div>
          </div>
        )}
        {inv.paidAt && (
          <div className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-ok">
            <CheckCircle2 size={16} /> {amountDue(inv) === 0 && inv.prepaid > 0 ? `Fully paid at booking (${LABEL[inv.paidWith ?? 'card']})` : `Paid by ${LABEL[inv.paidWith ?? 'cash']}`}
          </div>
        )}
      </div>

      <div className="no-print mt-4 space-y-3">
        {!inv.paidAt && (
          <div>
            <div className="mb-2 text-sm font-semibold">Take payment of {formatPKR(amountDue(inv))}</div>
            <div className="flex flex-wrap gap-2">
              {METHODS.map(([m, label]) => (
                <Button key={m} variant="ghost" onClick={() => act((d) => payInvoice(d, inv.id, m, Date.now()))}>
                  {label}
                </Button>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted">Demo — no money is charged.</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" disabled={!phoneOk} onClick={sendWhatsApp} className="bg-[#1f7a4d] hover:bg-[#186640]">
            <MessageCircle size={16} /> Send on WhatsApp
          </Button>
          <Button variant="ghost" onClick={() => printOnly(document.getElementById(`inv-${inv.id}`))}>
            <Printer size={16} /> Print / PDF
          </Button>
          {inv.paidAt ? <Badge tone="ok">Paid</Badge> : <Badge tone="warn">Unpaid</Badge>}
        </div>
        {!phoneOk && <p className="text-xs text-warn">The guest's number ({b.guest.phone}) isn't a Pakistani mobile, so WhatsApp can't be used.</p>}
      </div>
    </div>
  )
}
