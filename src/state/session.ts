// Per-tab UI state: which demo role this tab is playing, and the booking the
// guest is putting together.

import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { addDays, todayKey } from '../domain/dates'
import type { DateKey, RoomTypeId } from '../domain/types'

export type Role = 'guest' | 'reception' | 'staff' | 'owner'

export const ROLE_LABEL: Record<Role, string> = { guest: 'Guest', reception: 'Reception', staff: 'Staff', owner: 'Owner' }
const PINS: Record<Role, string | null> = { guest: null, reception: '1234', staff: '1234', owner: '0000' }
const KEY = 'hb:role'

const listeners = new Set<() => void>()
const readUnlocked = (): Role[] => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as Role[]
  } catch {
    return []
  }
}
let unlocked = readUnlocked()

export function unlockRole(r: Role, pin: string): boolean {
  if (PINS[r] !== null && PINS[r] !== pin) return false
  if (!unlocked.includes(r)) unlocked = [...unlocked, r]
  try {
    sessionStorage.setItem(KEY, JSON.stringify(unlocked))
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l())
  return true
}

export function lockAll() {
  unlocked = []
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l())
}

export function useUnlocked(r: Role): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => r === 'guest' || unlocked.includes(r),
  )
}

export interface BookingDraft {
  typeId: RoomTypeId
  checkIn: DateKey | null
  checkOut: DateKey | null
  guests: number
  addOnIds: string[]
  set: (patch: Partial<Omit<BookingDraft, 'set' | 'reset'>>) => void
  reset: () => void
}

const fresh = () => ({
  typeId: 'deluxe' as RoomTypeId,
  checkIn: addDays(todayKey(), 1),
  checkOut: addDays(todayKey(), 3),
  guests: 2,
  addOnIds: ['breakfast'],
})

export const useBookingDraft = create<BookingDraft>((set) => ({
  ...fresh(),
  set: (patch) => set(patch),
  reset: () => set(fresh()),
}))
