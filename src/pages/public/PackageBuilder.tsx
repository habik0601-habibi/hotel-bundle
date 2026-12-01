import { Bed, Car, Clock, Coffee, Flame, Waves, type LucideIcon } from 'lucide-react'
import { formatPKR } from '../../domain/pricing'
import { useHotel } from '../../state/hotel'
import { Toggle } from '../../ui/kit'

const ICONS: Record<string, LucideIcon> = { coffee: Coffee, car: Car, clock: Clock, flame: Flame, waves: Waves, bed: Bed }

/** "Build your stay": switch extras on and off and watch the total. */
export function PackageBuilder({ nights, direct, value, onChange }: { nights: number; direct: boolean; value: string[]; onChange: (ids: string[]) => void }) {
  const addOns = useHotel((s) => s.addOns)
  const n = Math.max(1, nights)
  const cost = (id: string) => {
    const a = addOns.find((x) => x.id === id)
    if (!a || (direct && a.freeWithDirect)) return 0
    return a.price * (a.unit === 'per-night' ? n : 1)
  }
  const total = value.reduce((t, id) => t + cost(id), 0)

  return (
    <div>
      <ul className="divide-y divide-line rounded-3xl border border-line bg-snow">
        {addOns.map((a) => {
          const Icon = ICONS[a.icon] ?? Coffee
          const on = value.includes(a.id)
          const free = direct && a.freeWithDirect
          return (
            <li key={a.id} className="flex items-center gap-3 px-4 py-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mist text-pine">
                <Icon size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{a.name}</div>
                <div className="text-sm text-muted">
                  {free ? (
                    <span className="font-semibold text-ok">Free when you book direct</span>
                  ) : (
                    <>
                      +{formatPKR(a.price)} {a.unit === 'per-night' ? 'per night' : 'per stay'}
                    </>
                  )}
                </div>
              </div>
              <Toggle label={a.name} on={on} onChange={(v) => onChange(v ? [...value, a.id] : value.filter((x) => x !== a.id))} />
            </li>
          )
        })}
      </ul>
      <div className="mt-3 flex items-center justify-between rounded-2xl bg-pine px-4 py-3 text-snow">
        <span className="font-semibold">Your extras</span>
        <span className="tabular font-display text-2xl font-semibold text-lantern">{formatPKR(total)}</span>
      </div>
    </div>
  )
}
