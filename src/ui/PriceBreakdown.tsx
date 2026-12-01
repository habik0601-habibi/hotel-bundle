import { formatPKR } from '../domain/pricing'
import type { QuoteLine } from '../domain/types'
import { cx } from './kit'

export function PriceBreakdown({ lines, total, className }: { lines: QuoteLine[]; total: number; className?: string }) {
  return (
    <div className={cx('text-sm', className)}>
      <ul className="space-y-1.5">
        {lines.map((l, i) => (
          <li key={i} className="flex justify-between gap-4">
            <span className="text-muted">{l.label}</span>
            <span className={cx('tabular shrink-0', l.amount < 0 && 'text-ok')}>{l.amount === 0 ? 'Free' : formatPKR(l.amount)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
        <span className="font-semibold">Total</span>
        <span className="tabular font-display text-2xl font-semibold">{formatPKR(total)}</span>
      </div>
    </div>
  )
}
