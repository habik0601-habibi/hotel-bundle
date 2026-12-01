import { Check } from 'lucide-react'
import { formatPKR } from '../../domain/pricing'
import type { Quote } from '../../domain/types'

/** Third-party site vs booking direct, for the stay the guest picked. */
export function OfferCompare({ direct, thirdParty }: { direct: Quote; thirdParty: Quote }) {
  const saving = thirdParty.total - direct.total
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-3xl border border-line bg-snow/60 p-4">
        <div className="text-sm font-semibold text-muted">Third-party site</div>
        <div className="mt-1 text-sm text-muted">Standard price</div>
        <div className="tabular mt-3 font-display text-2xl text-slate/60 line-through decoration-1">{formatPKR(thirdParty.total)}</div>
        <ul className="mt-3 space-y-1 text-sm text-muted">
          <li>Breakfast charged extra</li>
          <li>Checkout at 12 pm</li>
        </ul>
      </div>
      <div className="rounded-3xl border-2 border-lantern bg-snow p-4 shadow-[0_8px_30px_-12px_rgb(227_162_59/0.6)]">
        <div className="text-sm font-semibold text-walnut">Book direct with us</div>
        <div className="mt-1 text-sm text-slate">10% off + free breakfast + free late checkout</div>
        <div className="tabular mt-3 font-display text-3xl font-semibold text-pine">{formatPKR(direct.total)}</div>
        <ul className="mt-3 space-y-1 text-sm">
          {['10% off your room', 'Breakfast included', 'Late checkout at 2 pm'].map((t) => (
            <li key={t} className="flex items-center gap-1.5">
              <Check size={15} className="text-ok" />
              {t}
            </li>
          ))}
        </ul>
        {saving > 0 && <div className="mt-3 rounded-xl bg-ok/10 px-3 py-2 text-sm font-semibold text-ok">You save {formatPKR(saving)}</div>}
      </div>
    </div>
  )
}
