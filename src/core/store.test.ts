import { describe, expect, it, vi } from 'vitest'
import { memoryKV, memoryLock } from './infra'
import { memoryChannelHub, Store } from './store'

type S = { n: number }
const KEY = 'hb:test'
const make = (kv = memoryKV(), lock = memoryLock(), version = 1) =>
  new Store<S>({ kv, lock, key: KEY, version, seed: () => ({ n: 0 }) })

describe('Store', () => {
  it('seeds when empty', () => {
    const kv = memoryKV()
    const s = make(kv)
    expect(s.get()).toEqual({ n: 0 })
    expect(JSON.parse(kv.get(KEY)!)).toEqual({ version: 1, state: { n: 0 } })
  })

  it('reseeds on corrupt json', () => {
    const kv = memoryKV()
    kv.set(KEY, '{oops')
    expect(make(kv).get()).toEqual({ n: 0 })
  })

  it('reseeds on version change', () => {
    const kv = memoryKV()
    kv.set(KEY, JSON.stringify({ version: 1, state: { n: 5 } }))
    expect(make(kv, memoryLock(), 2).get().n).toBe(0)
  })

  it('transact persists and notifies', async () => {
    const kv = memoryKV()
    const s = make(kv)
    const spy = vi.fn()
    s.subscribe(spy)
    await s.transact((d) => {
      d.n++
    })
    expect(s.get().n).toBe(1)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(make(kv).get().n).toBe(1)
  })

  it('throwing transact saves nothing', async () => {
    const s = make()
    await expect(
      s.transact(() => {
        throw new Error('x')
      }),
    ).rejects.toThrow('x')
    expect(s.get().n).toBe(0)
  })

  it('serialises concurrent transactions', async () => {
    const kv = memoryKV()
    const lock = memoryLock()
    const hub = memoryChannelHub()
    const opts = { kv, lock, key: KEY, version: 1, seed: () => ({ n: 0 }) }
    const a = new Store<S>({ ...opts, channel: hub() })
    const b = new Store<S>({ ...opts, channel: hub() })
    const jobs: Promise<unknown>[] = []
    for (let i = 0; i < 50; i++) {
      jobs.push(a.transact((d) => void d.n++))
      jobs.push(b.transact((d) => void d.n++))
    }
    await Promise.all(jobs)
    expect(a.get().n).toBe(100)
    expect(b.get().n).toBe(100)
  })
})
