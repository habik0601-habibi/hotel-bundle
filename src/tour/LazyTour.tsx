import { Component, lazy, Suspense, type ComponentProps, type ReactNode } from 'react'
import { Mountains } from '../ui/Mountains'
import type { TourCanvas as TC } from './TourCanvas'

const TourCanvas = lazy(() => import('./TourCanvas').then((m) => ({ default: m.TourCanvas })))

/** If the 3D code fails to load or crashes, show the painted view instead of breaking the page. */
class TourBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** The 3D tour, loaded on demand (three.js is large) with a painted fallback while it loads. */
export function LazyTour(props: ComponentProps<typeof TC>) {
  const fallback = (
    <div className={`relative overflow-hidden ${props.className ?? 'h-[340px] sm:h-[460px]'}`}>
      <Mountains className="absolute inset-0 h-full w-full" />
    </div>
  )
  return (
    <TourBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <TourCanvas {...props} />
      </Suspense>
    </TourBoundary>
  )
}
