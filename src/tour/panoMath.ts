// Pure maths for 360° photos: where a point of the photo sits in the 3D
// view, and how to lay 1–4 ordinary photos onto a 360° canvas.

const R = 10

/** Direction in the 3D view of a point in the photo (u across, v down; 0..1). */
export function at(u: number, v: number): [number, number, number] {
  const phi = u * Math.PI * 2
  const theta = v * Math.PI
  return [R * Math.cos(phi) * Math.sin(theta), R * Math.cos(theta), R * Math.sin(phi) * Math.sin(theta)]
}

/** Inverse of at(): which point of the photo a view direction looks at. */
export function uvFromDir(x: number, y: number, z: number): { u: number; v: number } {
  const len = Math.hypot(x, y, z) || 1
  const theta = Math.acos(Math.max(-1, Math.min(1, y / len)))
  const phi = Math.atan2(z, x)
  return { u: (((phi / (Math.PI * 2)) % 1) + 1) % 1, v: theta / Math.PI }
}

/** Camera yaw that looks at column u of the photo. */
export function facing(u: number) {
  const phi = u * Math.PI * 2
  return Math.atan2(-Math.cos(phi), -Math.sin(phi))
}

export interface Size {
  w: number
  h: number
}

/** A photo that is already a full 360° panorama (2:1). */
export const isEquirect = ({ w, h }: Size) => Math.abs(w / h - 2) < 0.05

export const OUT_W = 4096
export const OUT_H = 2048
const JOIN_H = 1600

export interface PanoPlan {
  equirect: boolean
  /** All photos scaled to this common height and joined left to right. */
  joinedH: number
  joinedW: number
  widths: number[]
  xs: number[]
  /** Where the joined photos sit on the 360° canvas. */
  band: { x: number; y: number; w: number; h: number }
  full360: boolean
}

/**
 * Lay photos onto a OUT_W × OUT_H 360° canvas. Photos are joined in order,
 * each overlapping the previous by `overlap` (0..0.5) of its width, then
 * scaled so they span `coverageDeg` of the circle, centred on the horizon.
 */
export function planPanorama(sizes: Size[], opts: { overlap: number; coverageDeg: number }): PanoPlan {
  if (sizes.length === 1 && isEquirect(sizes[0])) {
    return { equirect: true, joinedH: sizes[0].h, joinedW: sizes[0].w, widths: [sizes[0].w], xs: [0], band: { x: 0, y: 0, w: OUT_W, h: OUT_H }, full360: true }
  }
  const joinedH = Math.min(JOIN_H, ...sizes.map((s) => s.h))
  const widths = sizes.map((s) => (s.w * joinedH) / s.h)
  const xs: number[] = []
  let x = 0
  widths.forEach((w, i) => {
    xs.push(x)
    if (i < widths.length - 1) x += w * (1 - opts.overlap)
  })
  const joinedW = xs[xs.length - 1] + widths[widths.length - 1]

  let w = (Math.min(360, Math.max(10, opts.coverageDeg)) / 360) * OUT_W
  let h = joinedH * (w / joinedW)
  if (h > OUT_H) {
    h = OUT_H
    w = joinedW * (h / joinedH)
  }
  return { equirect: false, joinedH, joinedW, widths, xs, band: { x: (OUT_W - w) / 2, y: (OUT_H - h) / 2, w, h }, full360: w >= OUT_W - 1 }
}

/** Horizontal degrees one photo covers: normal phone photos ~73°, wide strips more. */
const photoDeg = ({ w, h }: Size) => Math.min(360, (w / h) * 55)

/** A starting guess for how far around the room the photos reach. */
export function defaultCoverage(sizes: Size[], overlap: number): number {
  if (sizes.length === 1 && sizes[0].w / sizes[0].h >= 3) return 360
  const total = sizes.reduce((t, s, i) => t + photoDeg(s) * (i === 0 ? 1 : 1 - overlap), 0)
  return Math.min(360, Math.round(total / 5) * 5)
}
