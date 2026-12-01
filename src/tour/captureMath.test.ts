import { describe, expect, it } from 'vitest'
import {
  angleBetween,
  cameraDir,
  captureTargets,
  dirFromYawPitch,
  matrixFromAngles,
  matrixFromOrientation,
  projectToImage,
  uvToYawPitch,
  yawPitchOf,
  yawPitchToUv,
} from './captureMath'

const near = (a: number[], b: number[]) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i], 6))

describe('phone motion sensor to camera direction', () => {
  it('phone held upright facing north looks at the horizon, straight ahead', () => {
    const d = cameraDir(matrixFromOrientation(0, 90, 0))
    near(d, [0, 1, 0])
    const { yaw, pitch } = yawPitchOf(d)
    expect(yaw).toBeCloseTo(0, 6)
    expect(pitch).toBeCloseTo(0, 6)
  })

  it('turning the phone left (compass alpha 90) looks west', () => {
    expect(yawPitchOf(cameraDir(matrixFromOrientation(90, 90, 0))).yaw).toBeCloseTo(-90, 6)
  })

  it('tilting the top of the phone back looks up', () => {
    expect(yawPitchOf(cameraDir(matrixFromOrientation(0, 135, 0))).pitch).toBeCloseTo(45, 6)
  })

  it('yaw/pitch/roll angles build the same matrix as the sensor', () => {
    near(matrixFromAngles(0, 0, 0), matrixFromOrientation(0, 90, 0))
    const { yaw, pitch } = yawPitchOf(cameraDir(matrixFromAngles(30, 20, 0)))
    expect(yaw).toBeCloseTo(30, 6)
    expect(pitch).toBeCloseTo(20, 6)
  })
})

describe('projecting a direction into a photo', () => {
  const tanV = Math.tan((65 / 2) * (Math.PI / 180))
  const tanH = tanV * 0.75

  it('the aimed-at direction lands in the centre', () => {
    const R = matrixFromAngles(10, 5, 0)
    const p = projectToImage(R, dirFromYawPitch(10, 5), tanH, tanV)!
    expect(p.x).toBeCloseTo(0, 6)
    expect(p.y).toBeCloseTo(0, 6)
  })

  it('a point to the right lands right of centre; behind the camera is not in the photo', () => {
    const R = matrixFromAngles(0, 0, 0)
    const p = projectToImage(R, dirFromYawPitch(10, 0), tanH, tanV)!
    expect(p.x).toBeCloseTo(Math.tan((10 * Math.PI) / 180) / tanH, 6)
    expect(p.y).toBeCloseTo(0, 6)
    expect(projectToImage(R, dirFromYawPitch(180, 0), tanH, tanV)).toBeNull()
  })

  it('a point above lands in the upper half', () => {
    const p = projectToImage(matrixFromAngles(0, 0, 0), dirFromYawPitch(0, 10), tanH, tanV)!
    expect(p.y).toBeGreaterThan(0)
  })

  it('rolling the phone does not change where it points, only how the photo is turned', () => {
    const R = matrixFromAngles(0, 0, 90)
    near(cameraDir(R), [0, 1, 0])
    const p = projectToImage(R, dirFromYawPitch(10, 0), tanH, tanV)!
    expect(Math.abs(p.x)).toBeLessThan(1e-6)
    expect(Math.abs(p.y)).toBeGreaterThan(0.1)
  })
})

describe('capture targets and 360° mapping', () => {
  it('20 shots: 8 around the horizon, 6 looking up, 6 looking down (no gaps between them)', () => {
    const t = captureTargets()
    expect(t).toHaveLength(20)
    expect(t.filter((x) => x.pitch === 0)).toHaveLength(8)
    expect(t.filter((x) => x.pitch === 45)).toHaveLength(6)
    expect(t.filter((x) => x.pitch === -45)).toHaveLength(6)
    expect(t[0]).toEqual({ yaw: 0, pitch: 0 })
  })

  it('angle between directions', () => {
    expect(angleBetween(dirFromYawPitch(0, 0), dirFromYawPitch(90, 0))).toBeCloseTo(90, 6)
    expect(angleBetween(dirFromYawPitch(20, 10), dirFromYawPitch(20, 10))).toBeCloseTo(0, 4)
  })

  it('the first shot sits in the middle of the 360° photo, turning right moves right', () => {
    expect(yawPitchToUv(40, 0, 40)).toEqual({ u: 0.5, v: 0.5 })
    expect(yawPitchToUv(130, 0, 40).u).toBeCloseTo(0.75, 6)
    expect(yawPitchToUv(40, 90, 40).v).toBeCloseTo(0, 6)
    const back = uvToYawPitch(0.3, 0.7, 40)
    const uv = yawPitchToUv(back.yaw, back.pitch, 40)
    expect(uv.u).toBeCloseTo(0.3, 6)
    expect(uv.v).toBeCloseTo(0.7, 6)
  })
})
