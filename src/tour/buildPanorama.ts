// Turns 1–4 room photos into one 360° (2:1) image in the browser.
// A photo that is already 360° is used as it is. Otherwise the photos are
// joined left to right with a soft blend where they overlap, placed on the
// horizon, and the rest of the sphere (ceiling, floor, unseen walls) is
// filled with a blurred wash of the same colours.

import { OUT_H, OUT_W, planPanorama, type PanoPlan } from './panoMath'

export interface BuiltPanorama {
  blob: Blob
  /** 640×360 JPEG data URL for room cards. */
  thumb: string
  plan: PanoPlan
}

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

/** Fade an image's edges by multiplying its alpha with gradients. */
function feather(c: HTMLCanvasElement, left: number, right: number, top: number, bottom: number) {
  const g = c.getContext('2d')!
  g.globalCompositeOperation = 'destination-in'
  if (left || right) {
    const lg = g.createLinearGradient(0, 0, c.width, 0)
    lg.addColorStop(0, left ? 'rgba(0,0,0,0)' : '#000')
    lg.addColorStop(Math.min(0.49, left / c.width) || 0, '#000')
    lg.addColorStop(1 - (Math.min(0.49, right / c.width) || 0), '#000')
    lg.addColorStop(1, right ? 'rgba(0,0,0,0)' : '#000')
    g.fillStyle = lg
    g.fillRect(0, 0, c.width, c.height)
  }
  if (top || bottom) {
    const vg = g.createLinearGradient(0, 0, 0, c.height)
    vg.addColorStop(0, top ? 'rgba(0,0,0,0)' : '#000')
    vg.addColorStop(Math.min(0.49, top / c.height) || 0, '#000')
    vg.addColorStop(1 - (Math.min(0.49, bottom / c.height) || 0), '#000')
    vg.addColorStop(1, bottom ? 'rgba(0,0,0,0)' : '#000')
    g.fillStyle = vg
    g.fillRect(0, 0, c.width, c.height)
  }
  g.globalCompositeOperation = 'source-over'
}

const toBlob = (c: HTMLCanvasElement, q: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not encode the image'))), 'image/jpeg', q))

export async function buildPanorama(files: Blob[], opts: { overlap: number; coverageDeg: number }): Promise<BuiltPanorama> {
  const bitmaps = await Promise.all(files.map((f) => createImageBitmap(f)))
  try {
    const plan = planPanorama(
      bitmaps.map((b) => ({ w: b.width, h: b.height })),
      opts,
    )
    const out = canvas(OUT_W, OUT_H)
    const g = out.getContext('2d')!

    if (plan.equirect) {
      g.drawImage(bitmaps[0], 0, 0, OUT_W, OUT_H)
    } else {
      // 1. Join the photos, blending each one into the previous over the overlap.
      const joined = canvas(plan.joinedW, plan.joinedH)
      const jg = joined.getContext('2d')!
      bitmaps.forEach((b, i) => {
        const w = plan.widths[i]
        const piece = canvas(w, plan.joinedH)
        piece.getContext('2d')!.drawImage(b, 0, 0, piece.width, piece.height)
        if (i > 0) feather(piece, w * opts.overlap, 0, 0, 0)
        jg.drawImage(piece, plan.xs[i], 0)
      })

      // 2. Fill the whole sphere with a blurred wash of the photos' colours.
      g.filter = 'blur(60px) saturate(0.9)'
      g.drawImage(joined, -120, -120, OUT_W + 240, OUT_H + 240)
      g.filter = 'none'

      // 3. Lay the sharp photos on the horizon with soft edges.
      const { band } = plan
      const sharp = canvas(band.w, band.h)
      sharp.getContext('2d')!.drawImage(joined, 0, 0, sharp.width, sharp.height)
      const side = plan.full360 ? 0 : band.w * 0.04
      feather(sharp, side, side, band.h * 0.08, band.h * 0.08)
      g.drawImage(sharp, band.x, band.y)
    }

    // Card thumbnail: a 16:9 window around the middle of the photos.
    const tw = plan.equirect ? OUT_W * 0.3 : Math.min(plan.band.w, (plan.band.h * 16) / 9)
    const th = (tw * 9) / 16
    const thumb = canvas(640, 360)
    thumb.getContext('2d')!.drawImage(out, OUT_W / 2 - tw / 2, OUT_H / 2 - th / 2, tw, th, 0, 0, 640, 360)

    return { blob: await toBlob(out, 0.85), thumb: thumb.toDataURL('image/jpeg', 0.72), plan }
  } finally {
    bitmaps.forEach((b) => b.close())
  }
}
