import { describe, expect, it } from 'vitest'
import { at, defaultCoverage, isEquirect, planPanorama, uvFromDir } from './panoMath'

describe('panorama layout', () => {
  it('detects a ready-made 360 photo', () => {
    expect(isEquirect({ w: 8192, h: 4096 })).toBe(true)
    expect(isEquirect({ w: 4000, h: 3000 })).toBe(false)
  })

  it('uses a 360 photo as the whole sphere', () => {
    const p = planPanorama([{ w: 8192, h: 4096 }], { overlap: 0.2, coverageDeg: 360 })
    expect(p.equirect).toBe(true)
    expect(p.band).toEqual({ x: 0, y: 0, w: 4096, h: 2048 })
  })

  it('joins photos side by side with overlap and centres them', () => {
    const p = planPanorama(
      [
        { w: 1000, h: 750 },
        { w: 2000, h: 1500 },
      ],
      { overlap: 0.2, coverageDeg: 140 },
    )
    expect(p.joinedH).toBe(750)
    expect(p.widths).toEqual([1000, 1000])
    expect(p.xs).toEqual([0, 800])
    expect(p.joinedW).toBe(1800)
    expect(p.band.w).toBeCloseTo((140 / 360) * 4096, 5)
    expect(p.band.h).toBeCloseTo(750 * (p.band.w / 1800), 5)
    expect(p.band.x).toBeCloseTo((4096 - p.band.w) / 2, 5)
    expect(p.band.y).toBeCloseTo((2048 - p.band.h) / 2, 5)
    expect(p.full360).toBe(false)
  })

  it('never makes the photos taller than the sphere', () => {
    const p = planPanorama([{ w: 500, h: 2000 }], { overlap: 0, coverageDeg: 360 })
    expect(p.band.h).toBe(2048)
    expect(p.band.w).toBe(512)
  })

  it('a phone panorama strip covers the full circle', () => {
    const p = planPanorama([{ w: 8000, h: 1000 }], { overlap: 0.2, coverageDeg: 360 })
    expect(p.full360).toBe(true)
    expect(p.band.w).toBe(4096)
  })

  it('guesses how far around the room the photos reach', () => {
    expect(defaultCoverage([{ w: 8000, h: 1000 }], 0.2)).toBe(360)
    expect(defaultCoverage([{ w: 4000, h: 3000 }], 0.2)).toBe(75)
    expect(
      defaultCoverage(
        [
          { w: 4000, h: 3000 },
          { w: 4000, h: 3000 },
          { w: 4000, h: 3000 },
        ],
        0.2,
      ),
    ).toBe(190)
  })

  it('a click direction maps back to the same photo position', () => {
    for (const u of [0.1, 0.5, 0.9]) {
      for (const v of [0.3, 0.6]) {
        const [x, y, z] = at(u, v)
        const back = uvFromDir(x, y, z)
        expect(back.u).toBeCloseTo(u, 6)
        expect(back.v).toBeCloseTo(v, 6)
      }
    }
  })
})
