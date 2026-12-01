// Maths for guided 360° capture: turning the phone's motion sensor into the
// direction the camera points, and finding where a direction lands in a photo.
//
// World frame: x = east, y = north, z = up. Device frame (W3C): x = right
// edge of the screen, y = top edge, z = out of the screen towards the user;
// the back camera looks along -z. A Mat3 R (row-major) maps device to world.

export type Vec3 = [number, number, number]
export type Mat3 = number[]

const RAD = Math.PI / 180

/** Device orientation event angles (degrees) to the device-to-world matrix: R = Rz(alpha) Rx(beta) Ry(gamma). */
export function matrixFromOrientation(alpha: number, beta: number, gamma: number): Mat3 {
  const [ca, sa] = [Math.cos(alpha * RAD), Math.sin(alpha * RAD)]
  const [cb, sb] = [Math.cos(beta * RAD), Math.sin(beta * RAD)]
  const [cg, sg] = [Math.cos(gamma * RAD), Math.sin(gamma * RAD)]
  return [
    ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg,
    sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg,
    -cb * sg, sb, cb * cg,
  ]
}

export function dirFromYawPitch(yaw: number, pitch: number): Vec3 {
  return [Math.sin(yaw * RAD) * Math.cos(pitch * RAD), Math.cos(yaw * RAD) * Math.cos(pitch * RAD), Math.sin(pitch * RAD)]
}

/** yaw: degrees clockwise from north (turning right is positive); pitch: degrees up. */
export function yawPitchOf([x, y, z]: Vec3): { yaw: number; pitch: number } {
  const len = Math.hypot(x, y, z) || 1
  return { yaw: Math.atan2(x, y) / RAD, pitch: Math.asin(Math.max(-1, Math.min(1, z / len))) / RAD }
}

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

/** A camera pointing at yaw/pitch, turned clockwise by roll degrees (used for the sample-room mode). */
export function matrixFromAngles(yaw: number, pitch: number, roll: number): Mat3 {
  const f = dirFromYawPitch(yaw, pitch)
  const r0 = Math.abs(pitch) > 89.9 ? norm(cross(f, [Math.sin(yaw * RAD), Math.cos(yaw * RAD), 0])) : norm(cross(f, [0, 0, 1]))
  const u0 = cross(r0, f)
  const [c, s] = [Math.cos(roll * RAD), Math.sin(roll * RAD)]
  const r: Vec3 = [r0[0] * c - u0[0] * s, r0[1] * c - u0[1] * s, r0[2] * c - u0[2] * s]
  const u: Vec3 = [u0[0] * c + r0[0] * s, u0[1] * c + r0[1] * s, u0[2] * c + r0[2] * s]
  // columns: device x = r, device y = u, device z = -f
  return [r[0], u[0], -f[0], r[1], u[1], -f[1], r[2], u[2], -f[2]]
}

/** Where the back camera points, in world coordinates. */
export const cameraDir = (R: Mat3): Vec3 => [-R[2], -R[5], -R[8]]

/**
 * Where world direction d lands in a photo taken with camera R: x right, y up,
 * both -1..1 across the photo (beyond that it is outside). Null if behind.
 */
export function projectToImage(R: Mat3, d: Vec3, tanH: number, tanV: number): { x: number; y: number } | null {
  const dx = R[0] * d[0] + R[3] * d[1] + R[6] * d[2]
  const dy = R[1] * d[0] + R[4] * d[1] + R[7] * d[2]
  const dz = R[2] * d[0] + R[5] * d[1] + R[8] * d[2]
  const forward = -dz
  if (forward <= 1e-6) return null
  return { x: dx / forward / tanH, y: dy / forward / tanV }
}

/**
 * Shot order: 8 around the horizon, then 6 looking up, then 6 looking down.
 * At 45° up or down a portrait photo spans about 70° of turn, so six per ring
 * (60° apart) overlap; four would leave gaps.
 */
export function captureTargets(): { yaw: number; pitch: number }[] {
  const out: { yaw: number; pitch: number }[] = []
  for (let i = 0; i < 8; i++) out.push({ yaw: i * 45, pitch: 0 })
  for (let i = 0; i < 6; i++) out.push({ yaw: i * 60 + 30, pitch: 45 })
  for (let i = 0; i < 6; i++) out.push({ yaw: i * 60, pitch: -45 })
  return out
}

export function angleBetween(a: Vec3, b: Vec3): number {
  const dot = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / ((Math.hypot(...a) || 1) * (Math.hypot(...b) || 1))
  return Math.acos(Math.max(-1, Math.min(1, dot))) / RAD
}

const wrap180 = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180

/** Position in the 360° photo (u across, v down) of a direction; yaw0 sits in the middle. */
export function yawPitchToUv(yaw: number, pitch: number, yaw0: number): { u: number; v: number } {
  return { u: 0.5 + wrap180(yaw - yaw0) / 360, v: 0.5 - pitch / 180 }
}

export function uvToYawPitch(u: number, v: number, yaw0: number): { yaw: number; pitch: number } {
  return { yaw: (u - 0.5) * 360 + yaw0, pitch: 90 - v * 180 }
}
