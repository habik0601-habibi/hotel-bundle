// Small hand-built SVG charts for the owner dashboard.
// Palette validated with the dataviz validator (light surface #f7f9f8).

import { useState } from 'react'
import { formatDate } from '../../domain/dates'
import { formatPKR } from '../../domain/pricing'
import type { BookingSource, DateKey } from '../../domain/types'

export const SOURCE_COLOR: Record<BookingSource, string> = { website: '#1f8a5e', 'third-party': '#d18a1f', desk: '#4f6fb8' }
export const SOURCE_LABEL: Record<BookingSource, string> = { website: 'Book direct (website)', 'third-party': 'Third-party sites', desk: 'Walk-in / desk' }

const short = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n))

/** Daily sales, one bar per day, with a hover tooltip. */
export function SalesBars({ data }: { data: { date: DateKey; total: number }[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 720
  const H = 220
  const pad = { l: 44, r: 8, t: 12, b: 26 }
  const max = Math.max(1, ...data.map((d) => d.total))
  const nice = Math.ceil(max / 50000) * 50000
  const step = (W - pad.l - pad.r) / data.length
  const bw = Math.max(2, step - 2)
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / nice)
  const ticks = [0, nice / 2, nice]
  const h = hover !== null ? data[hover] : null

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Sales per day for the last 30 days" onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="rgb(38 49 58 / 0.1)" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#5f6d72" className="tabular">
              {short(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.l + i * step + 1
          const top = y(d.total)
          const bh = Math.max(0, H - pad.b - top)
          const r = Math.min(4, bh / 2, bw / 2)
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)}>
              <rect x={pad.l + i * step} y={pad.t} width={step} height={H - pad.t - pad.b} fill="transparent" />
              {bh > 0 && (
                <path
                  d={`M${x},${H - pad.b} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${H - pad.b} Z`}
                  fill={hover === i ? '#1e3a2f' : '#2c5243'}
                  opacity={hover === null || hover === i ? 1 : 0.55}
                />
              )}
              {i % 5 === 0 && (
                <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#5f6d72">
                  {formatDate(d.date)}
                </text>
              )}
            </g>
          )
        })}
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="rgb(38 49 58 / 0.25)" />
      </svg>
      {h && hover !== null && (
        <div
          className="pointer-events-none absolute top-0 rounded-xl bg-slate px-3 py-2 text-xs text-snow shadow-lg"
          style={{ left: `${((pad.l + hover * step + step / 2) / W) * 100}%`, transform: 'translateX(-50%)' }}
        >
          <div className="font-semibold">{formatDate(h.date, { weekday: 'short', day: 'numeric', month: 'short' })}</div>
          <div className="tabular">{formatPKR(h.total)}</div>
        </div>
      )}
    </div>
  )
}

/** Share of bookings by channel: one stacked bar, every segment labelled. */
export function SourceMixBar({ mix }: { mix: Record<BookingSource, number> }) {
  const [hover, setHover] = useState<BookingSource | null>(null)
  const keys = Object.keys(SOURCE_COLOR) as BookingSource[]
  const total = keys.reduce((t, k) => t + mix[k], 0) || 1
  return (
    <div>
      <div className="flex h-5 w-full gap-[2px] overflow-hidden rounded-[4px]" role="img" aria-label="Bookings by channel">
        {keys.map((k) =>
          mix[k] > 0 ? (
            <div
              key={k}
              onMouseEnter={() => setHover(k)}
              onMouseLeave={() => setHover(null)}
              title={`${SOURCE_LABEL[k]}: ${mix[k]}`}
              style={{ width: `${(mix[k] / total) * 100}%`, background: SOURCE_COLOR[k], opacity: hover && hover !== k ? 0.5 : 1 }}
            />
          ) : null,
        )}
      </div>
      <ul className="mt-3 space-y-1.5 text-sm">
        {keys.map((k) => (
          <li key={k} className="flex items-center gap-2">
            <span className="size-3 rounded-[3px]" style={{ background: SOURCE_COLOR[k] }} />
            <span className="flex-1">{SOURCE_LABEL[k]}</span>
            <span className="tabular font-semibold">{mix[k]}</span>
            <span className="tabular w-10 text-right text-muted">{Math.round((mix[k] / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Horizontal bars for a ranked list of amounts. */
export function RankBars({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="text-sm">
          <div className="flex justify-between gap-2">
            <span>{r.label}</span>
            <span className="tabular font-semibold">{formatPKR(r.value)}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-mist">
            <div className="h-2 rounded-full bg-pine-2" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
