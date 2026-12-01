import { lazy, Suspense, type ComponentProps } from 'react'
import { Mountains } from '../ui/Mountains'
import type { TourCanvas as TC } from './TourCanvas'

const TourCanvas = lazy(() => import('./TourCanvas').then((m) => ({ default: m.TourCanvas })))

/** The 3D tour, loaded on demand (three.js is large) with a painted fallback while it loads. */
export function LazyTour(props: ComponentProps<typeof TC>) {
  return (
    <Suspense fallback={<div className={`relative overflow-hidden ${props.className ?? 'h-[340px] sm:h-[460px]'}`}><Mountains className="absolute inset-0 h-full w-full" /></div>}>
      <TourCanvas {...props} />
    </Suspense>
  )
}
