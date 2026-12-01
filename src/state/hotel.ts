// The browser's single hotel store: localStorage + Web Locks + BroadcastChannel.
// Every tab (guest, reception, staff, owner) reads and writes the same data
// and re-renders when any tab changes it.

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { browserKV, browserLock } from '../core/infra'
import { broadcastChannel, Store } from '../core/store'
import { buildSeed } from '../data/seed'
import type { HotelState } from '../domain/types'

export const hotel = new Store<HotelState>({
  kv: browserKV,
  lock: browserLock(),
  key: 'hb:state',
  version: 1,
  seed: () => buildSeed(Date.now()),
  channel: broadcastChannel('hotel-bundle'),
})

const subscribe = (cb: () => void) => hotel.subscribe(cb)

/**
 * Select a slice of hotel state. The selector re-runs only when the state
 * object changes, so selectors may build new arrays safely.
 */
export function useHotel<T>(sel: (s: HotelState) => T): T {
  const memo = useRef<{ state: HotelState; value: T; sel: typeof sel } | null>(null)
  const get = () => {
    const state = hotel.get()
    const m = memo.current
    if (m && m.state === state && m.sel === sel) return m.value
    const value = sel(state)
    memo.current = { state, value, sel }
    return value
  }
  return useSyncExternalStore(subscribe, get, get)
}

export const act = <R,>(fn: (d: HotelState) => R) => hotel.transact(fn)

export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}

if (typeof window !== 'undefined') Object.assign(window, { hotel, act })
