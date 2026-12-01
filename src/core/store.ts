// The hotel's whole "database": one JSON document in key-value storage.
//
// Every change goes through transact(): take a lock shared by all tabs,
// re-read the latest saved state (another tab may have written), apply the
// change to a copy, save it, then tell this tab and every other tab.
// With a real database this is a transaction - the business rules in
// src/domain don't change.

import { readJSON, type KV, type LockFn } from './infra'

export interface Channel {
  post(msg: unknown): void
  listen(cb: () => void): () => void
}

export interface StoreDeps<S> {
  kv: KV
  lock: LockFn
  key: string
  seed: () => S
  version: number
  channel?: Channel
}

interface Saved<S> {
  version: number
  state: S
}

export class Store<S> {
  private cache: S | null = null
  private subs = new Set<() => void>()
  private deps: StoreDeps<S>

  constructor(deps: StoreDeps<S>) {
    this.deps = deps
    deps.channel?.listen(() => {
      this.cache = null
      this.notify()
    })
  }

  /** Latest state. Treat as read-only; change it with transact(). */
  get(): S {
    if (!this.cache) this.cache = this.load()
    return this.cache
  }

  async transact<R>(fn: (draft: S) => R): Promise<R> {
    const { lock, key } = this.deps
    return lock(key, async () => {
      const draft = structuredClone(this.load())
      const result = fn(draft)
      this.save(draft)
      return result
    })
  }

  async reset(): Promise<void> {
    await this.deps.lock(this.deps.key, async () => this.save(this.deps.seed()))
  }

  subscribe(cb: () => void): () => void {
    this.subs.add(cb)
    return () => this.subs.delete(cb)
  }

  private load(): S {
    const { kv, key, version, seed } = this.deps
    const saved = readJSON<Saved<S> | null>(kv, key, null)
    if (saved && saved.version === version && saved.state) return saved.state
    const fresh = seed()
    kv.set(key, JSON.stringify({ version, state: fresh }))
    return fresh
  }

  private save(state: S) {
    const { kv, key, version, channel } = this.deps
    kv.set(key, JSON.stringify({ version, state }))
    this.cache = state
    this.notify()
    channel?.post({ type: 'changed' })
  }

  private notify() {
    for (const cb of this.subs) cb()
  }
}

/** In-process stand-in for BroadcastChannel (tests): posts reach every other member. */
export function memoryChannelHub() {
  const members = new Set<() => void>()
  return (): Channel => {
    let mine: (() => void) | null = null
    return {
      post() {
        for (const m of members) if (m !== mine) m()
      },
      listen(cb) {
        mine = cb
        members.add(cb)
        return () => members.delete(cb)
      },
    }
  }
}

/** BroadcastChannel-backed channel for real browser tabs. */
export function broadcastChannel(name: string): Channel | undefined {
  if (typeof BroadcastChannel === 'undefined') return undefined
  const bc = new BroadcastChannel(name)
  return {
    post: (msg) => bc.postMessage(msg),
    listen(cb) {
      const h = () => cb()
      bc.addEventListener('message', h)
      return () => bc.removeEventListener('message', h)
    },
  }
}
