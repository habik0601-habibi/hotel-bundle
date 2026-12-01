// Stitches guided-capture photos into one 360° image. Every photo comes with
// the exact direction the phone was pointing (from its motion sensor), so each
// is placed where it belongs on the sphere and blended into its neighbours,
// strongest in its middle and fading out towards its edges.

import { cameraDir, dirFromYawPitch, projectToImage, yawPitchOf, type Mat3 } from './captureMath'

export interface Shot {
  /** Camera orientation, device to world. */
  R: Mat3
  image: ImageData
}

export interface StitchOptions {
  /** Field of view along the photo's long side, degrees. */
  fovDeg: number
  /** Yaw shown in the middle of the 360° photo (the first shot). */
  yaw0: number
  outW?: number
}

const RAD = Math.PI / 180

function lens(w: number, h: number, fovDeg: number) {
  const t = Math.tan((fovDeg / 2) * RAD)
  return w >= h ? { tanH: t, tanV: (t * h) / w } : { tanH: (t * w) / h, tanV: t }
}

const tick = () => new Promise((r) => setTimeout(r, 0))

export async function stitchShots(shots: Shot[], opts: StitchOptions, onProgress?: (p: number) => void): Promise<{ blob: Blob; thumb: string }> {
  const W = opts.outW ?? 4096
  const H = W / 2
  const prepared = shots.map((s) => {
    const { tanH, tanV } = lens(s.image.width, s.image.height, opts.fovDeg)
    const c = yawPitchOf(cameraDir(s.R))
    const radius = Math.atan(Math.hypot(tanH, tanV)) / RAD + 2
    return { ...s, tanH, tanV, yaw: c.yaw, pitch: c.pitch, cosR: Math.cos(radius * RAD) }
  })

  const out = new ImageData(W, H)
  const px = out.data
  const acc = new Float32Array(W * 4)
  let sumR = 0
  let sumG = 0
  let sumB = 0
  let covered = 0

  for (let y = 0; y < H; y++) {
    acc.fill(0)
    const pitch = 90 - ((y + 0.5) / H) * 180
    const sp = Math.sin(pitch * RAD)
    const cp = Math.cos(pitch * RAD)
    for (const s of prepared) {
      // Which yaws on this row are within the photo's reach?
      const spc = Math.sin(s.pitch * RAD)
      const cpc = Math.cos(s.pitch * RAD)
      const denom = cp * cpc
      const rhs = denom > 1e-6 ? (s.cosR - sp * spc) / denom : sp * spc >= s.cosR ? -2 : 2
      if (rhs > 1) continue
      const half = rhs <= -1 ? 180 : Math.acos(rhs) / RAD
      const centre = Math.round((((s.yaw - opts.yaw0 + 180) / 360) % 1) * W + W) % W
      const span = Math.min(W / 2, Math.ceil((half / 360) * W) + 1)
      const { data, width: sw, height: sh } = s.image
      for (let k = -span; k <= span; k++) {
        const x = (((centre + k) % W) + W) % W
        const yaw = ((x + 0.5) / W) * 360 - 180 + opts.yaw0
        const p = projectToImage(s.R, dirFromYawPitch(yaw, pitch), s.tanH, s.tanV)
        if (!p || p.x <= -1 || p.x >= 1 || p.y <= -1 || p.y >= 1) continue
        const w = (1 - p.x * p.x) * (1 - p.y * p.y)
        const sx = Math.round(((p.x + 1) / 2) * (sw - 1))
        const sy = Math.round(((1 - p.y) / 2) * (sh - 1))
        const i = (sy * sw + sx) * 4
        const o = x * 4
        acc[o] += data[i] * w
        acc[o + 1] += data[i + 1] * w
        acc[o + 2] += data[i + 2] * w
        acc[o + 3] += w
      }
    }
    for (let x = 0; x < W; x++) {
      const o = x * 4
      const w = acc[o + 3]
      if (w <= 0) continue
      const r = acc[o] / w
      const g = acc[o + 1] / w
      const b = acc[o + 2] / w
      const j = (y * W + x) * 4
      px[j] = r
      px[j + 1] = g
      px[j + 2] = b
      px[j + 3] = Math.min(255, w * 4 * 255)
      sumR += r
      sumG += g
      sumB += b
      covered++
    }
    if (y % 32 === 0) {
      onProgress?.(y / H)
      await tick()
    }
  }

  // Fill what no photo saw (usually right above and below) with the room's colours.
  const layer = document.createElement('canvas')
  layer.width = W
  layer.height = H
  layer.getContext('2d')!.putImageData(out, 0, 0)
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext('2d')!
  const n = covered || 1
  g.fillStyle = `rgb(${sumR / n | 0},${sumG / n | 0},${sumB / n | 0})`
  g.fillRect(0, 0, W, H)
  g.filter = 'blur(80px)'
  g.drawImage(layer, 0, 0)
  g.drawImage(layer, 0, 0)
  g.filter = 'blur(20px)'
  g.drawImage(layer, 0, 0)
  g.filter = 'none'
  g.drawImage(layer, 0, 0)
  onProgress?.(1)

  const thumb = document.createElement('canvas')
  thumb.width = 640
  thumb.height = 360
  const tw = W * 0.28
  thumb.getContext('2d')!.drawImage(canvas, W / 2 - tw / 2, H / 2 - (tw * 9) / 32, tw, (tw * 9) / 16, 0, 0, 640, 360)

  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('encode failed'))), 'image/jpeg', 0.88))
  return { blob, thumb: thumb.toDataURL('image/jpeg', 0.72) }
}

/** Sample-room mode: what a phone camera pointing with R would see inside a 360° photo. */
export function renderShot(pano: ImageData, R: Mat3, fovDeg: number, w: number, h: number): ImageData {
  const { tanH, tanV } = lens(w, h, fovDeg)
  const img = new ImageData(w, h)
  const { data, width: PW, height: PH } = pano
  for (let y = 0; y < h; y++) {
    const yn = 1 - ((y + 0.5) / h) * 2
    for (let x = 0; x < w; x++) {
      const xn = ((x + 0.5) / w) * 2 - 1
      const dx = xn * tanH
      const dy = yn * tanV
      const wx = R[0] * dx + R[1] * dy - R[2]
      const wy = R[3] * dx + R[4] * dy - R[5]
      const wz = R[6] * dx + R[7] * dy - R[8]
      const { yaw, pitch } = yawPitchOf([wx, wy, wz])
      const u = ((((yaw + 180) / 360) % 1) + 1) % 1
      const v = 0.5 - pitch / 180
      const i = (Math.min(PH - 1, Math.floor(v * PH)) * PW + Math.min(PW - 1, Math.floor(u * PW))) * 4
      const o = (y * w + x) * 4
      img.data[o] = data[i]
      img.data[o + 1] = data[i + 1]
      img.data[o + 2] = data[i + 2]
      img.data[o + 3] = 255
    }
  }
  return img
}
