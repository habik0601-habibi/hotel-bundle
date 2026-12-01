// Guided 360° capture on a phone: green dots show where to point next, a
// photo is taken automatically when the circle sits on the dot, and every
// photo is stored with the exact direction the phone was facing. The photos
// are then stitched into one 360° image right here in the browser.

import { Camera, Check, Download, RotateCcw, Smartphone, Sparkles, Undo2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { putImage } from '../../core/blobs'
import { QrCode } from '../../ui/chrome'
import { Button, cx } from '../../ui/kit'
import { angleBetween, cameraDir, captureTargets, dirFromYawPitch, matrixFromAngles, matrixFromOrientation, projectToImage, yawPitchOf, type Mat3 } from '../../tour/captureMath'
import { sceneFromTour } from '../../tour/customScenes'
import { LazyTour } from '../../tour/LazyTour'
import { facing } from '../../tour/panoMath'
import { renderShot, stitchShots, type Shot } from '../../tour/sphereStitch'

type Phase = 'intro' | 'capturing' | 'stitching' | 'done'

const TARGETS = captureTargets()
const AIM_DEG = 4
const HOLD_MS = 450
const MAX_SIDE = 1280
export const CAPTURE_KEY = 'capture:latest'

const sensorsLikely = () => typeof window !== 'undefined' && 'DeviceOrientationEvent' in window && matchMedia('(pointer: coarse)').matches

export function CapturePage() {
  const navigate = useNavigate()
  const [phase, setPhase] = useState<Phase>('intro')
  const [shots, setShots] = useState<Shot[]>([])
  const [yaw0, setYaw0] = useState(0)
  const [fov, setFov] = useState(65)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<{ blob: Blob; url: string; thumb: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [flash, setFlash] = useState(false)

  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const R = useRef<Mat3 | null>(null)
  const yaw0Ref = useRef<number | null>(null)
  const shotsRef = useRef<Shot[]>([])
  const overlay = useRef<HTMLDivElement>(null)
  const aimSince = useRef<number | null>(null)
  shotsRef.current = shots

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
  }
  useEffect(() => stop, [])
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url)
    },
    [result],
  )

  // --- Real capture with the phone's camera and motion sensor ---------------
  const start = async () => {
    setError(null)
    try {
      const DOE = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
      if (DOE.requestPermission && (await DOE.requestPermission()) !== 'granted') throw new Error('motion')
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      shotsRef.current = []
      setShots([])
      yaw0Ref.current = null
      setPhase('capturing')
    } catch (e) {
      stop()
      setError(
        (e as Error).message === 'motion'
          ? 'Motion access was declined. Allow it and try again.'
          : 'Could not open the camera. This needs a phone, a secure (https) page and camera permission.',
      )
    }
  }

  useEffect(() => {
    if (phase !== 'capturing') return
    const v = video.current
    if (v && stream.current) {
      v.srcObject = stream.current
      void v.play()
    }
    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.alpha === null || e.beta === null || e.gamma === null) return
      R.current = matrixFromOrientation(e.alpha, e.beta, e.gamma)
      if (yaw0Ref.current === null) {
        yaw0Ref.current = yawPitchOf(cameraDir(R.current)).yaw
        setYaw0(yaw0Ref.current)
      }
    }
    window.addEventListener('deviceorientation', onOrient)

    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const r = R.current
      const el = overlay.current
      const y0 = yaw0Ref.current
      if (!r || !el || y0 === null) return
      const i = shotsRef.current.length
      if (i >= TARGETS.length) return
      const tanV = Math.tan((fov / 2) * (Math.PI / 180))
      const tanH = (tanV * el.clientWidth) / el.clientHeight
      // place the dots
      TARGETS.forEach((t, k) => {
        const dot = el.querySelector<HTMLElement>(`[data-t="${k}"]`)
        if (!dot) return
        const p = projectToImage(r, dirFromYawPitch(y0 + t.yaw, t.pitch), tanH, tanV)
        const show = p && Math.abs(p.x) < 1.3 && Math.abs(p.y) < 1.3 && k >= i
        dot.style.opacity = show ? (k === i ? '1' : '0.45') : '0'
        if (p) dot.style.transform = `translate(-50%,-50%) translate(${((p.x + 1) / 2) * el.clientWidth}px, ${((1 - p.y) / 2) * el.clientHeight}px)`
      })
      // aimed at the next target long enough? take the photo
      const off = angleBetween(cameraDir(r), dirFromYawPitch(y0 + TARGETS[i].yaw, TARGETS[i].pitch))
      const ring = el.querySelector<HTMLElement>('[data-ring]')
      if (ring) ring.style.borderColor = off < AIM_DEG ? '#4ade80' : 'white'
      const now = performance.now()
      if (off < AIM_DEG) {
        aimSince.current ??= now
        if (now - aimSince.current > HOLD_MS) {
          aimSince.current = null
          takePhoto(r)
        }
      } else aimSince.current = null
    }
    loop()
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('deviceorientation', onOrient)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, fov])

  const takePhoto = (r: Mat3) => {
    const v = video.current
    if (!v || !v.videoWidth) return
    const s = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight))
    const c = document.createElement('canvas')
    c.width = Math.round(v.videoWidth * s)
    c.height = Math.round(v.videoHeight * s)
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.drawImage(v, 0, 0, c.width, c.height)
    const next = [...shotsRef.current, { R: [...r], image: g.getImageData(0, 0, c.width, c.height) }]
    shotsRef.current = next
    setShots(next)
    setFlash(true)
    setTimeout(() => setFlash(false), 180)
    navigator.vibrate?.(30)
    if (next.length === TARGETS.length) void finish(next, yaw0Ref.current ?? 0)
  }

  // --- Sample room (works on a laptop, no sensors) -------------------------
  const sample = async () => {
    setError(null)
    setPhase('capturing')
    setShots([])
    const img = new Image()
    img.src = '/tours/standard.jpg'
    await img.decode()
    const c = document.createElement('canvas')
    c.width = 2048
    c.height = 1024
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.drawImage(img, 0, 0, 2048, 1024)
    const pano = g.getImageData(0, 0, 2048, 1024)
    const list: Shot[] = []
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
    for (const t of TARGETS) {
      // a person's aim is never perfect: small random errors, all recorded in R
      const R2 = matrixFromAngles(t.yaw + rnd() * 3, t.pitch + rnd() * 2, rnd() * 3)
      list.push({ R: R2, image: renderShot(pano, R2, 65, 600, 800) })
      setShots([...list])
      await new Promise((r) => setTimeout(r, 140))
    }
    setYaw0(0)
    await finish(list, 0)
  }

  // --- Stitch ---------------------------------------------------------------
  const finish = async (list: Shot[], y0: number, lensDeg = fov) => {
    stop()
    setPhase('stitching')
    setProgress(0)
    try {
      const out = await stitchShots(list, { fovDeg: lensDeg, yaw0: y0 }, setProgress)
      setResult({ ...out, url: URL.createObjectURL(out.blob) })
      setPhase('done')
    } catch {
      setError('Stitching failed. Try again with the phone held steady.')
      setPhase('intro')
    }
  }

  const useForRoom = async () => {
    if (!result) return
    await putImage(CAPTURE_KEY, result.blob)
    navigate('/owner/add-room?from=capture')
  }

  const scene = useMemo(() => (result ? sceneFromTour('capture', 'Your 360° photo', { image: result.url, yaw: facing(0.5), hotspots: [] }) : null), [result])
  const captureUrl = typeof location !== 'undefined' ? `${location.origin}/capture` : '/capture'

  if (phase === 'capturing' && stream.current) {
    const i = shots.length
    return (
      <div className="fixed inset-0 z-50 bg-black text-snow">
        <video ref={video} muted playsInline className="absolute inset-0 h-full w-full object-cover" />
        <div ref={overlay} className="absolute inset-0 overflow-hidden">
          {TARGETS.map((_, k) => (
            <span key={k} data-t={k} style={{ opacity: 0 }} className={cx('absolute top-0 left-0 rounded-full bg-green-400 shadow-lg transition-opacity', k === i ? 'size-12' : 'size-7')} />
          ))}
          <span data-ring className="absolute top-1/2 left-1/2 size-16 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white" />
          {flash && <div className="absolute inset-0 bg-white/70" />}
        </div>
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
          <button onClick={() => (stop(), setPhase('intro'))} className="rounded-full bg-black/50 p-2" aria-label="Cancel">
            <X />
          </button>
          <span className="rounded-full bg-black/50 px-3 py-1 text-sm">Turn on the spot. Keep the phone upright.</span>
          <button onClick={() => setShots(shots.slice(0, -1))} disabled={!i} className="rounded-full bg-black/50 p-2 disabled:opacity-30" aria-label="Undo last photo">
            <Undo2 />
          </button>
        </div>
        <div className="absolute inset-x-0 bottom-0 space-y-3 p-5">
          <p className="text-center text-sm">{i < TARGETS.length ? 'Move the white circle onto the big green dot and hold still.' : 'Done'}</p>
          <div className="flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/30">
              <div className="h-full bg-green-400 transition-all" style={{ width: `${(i / TARGETS.length) * 100}%` }} />
            </div>
            <span className="tabular text-sm font-semibold">
              {i} of {TARGETS.length}
            </span>
          </div>
          {i >= 8 && i < TARGETS.length && (
            <Button variant="lantern" className="w-full" onClick={() => void finish(shots, yaw0)}>
              Finish with {i} photos
            </Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-mist">
      <div className="mx-auto max-w-3xl px-4 py-6">
        <Link to="/owner/add-room" className="text-sm text-muted underline">
          Back to Add a room
        </Link>
        <h1 className="mt-2 text-4xl font-semibold">Capture a 360° photo</h1>

        {phase === 'intro' && (
          <div className="mt-5 space-y-5">
            <p className="text-muted">
              Stand in the middle of the room. The camera shows green dots: turn until the white circle sits on the big dot and hold still. The photo is taken for you. 20 photos: 8 around the room, 6 looking up, 6 looking down.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-3xl bg-snow p-5">
                <Smartphone className="text-pine" />
                <h2 className="mt-2 text-xl font-semibold">On your phone</h2>
                {sensorsLikely() ? (
                  <Button size="lg" className="mt-4 w-full" onClick={start}>
                    <Camera size={18} /> Start capture
                  </Button>
                ) : (
                  <>
                    <p className="mt-1 text-sm text-muted">Open this page on a phone (it needs the camera and motion sensor):</p>
                    <QrCode value={captureUrl} size={150} className="mt-3" />
                    <p className="mt-2 text-xs break-all text-muted">{captureUrl}</p>
                  </>
                )}
              </div>
              <div className="rounded-3xl bg-snow p-5">
                <Sparkles className="text-pine" />
                <h2 className="mt-2 text-xl font-semibold">No phone handy?</h2>
                <p className="mt-1 text-sm text-muted">Watch the same process on a sample room: 20 photos are taken inside it with small aiming errors, then stitched.</p>
                <Button size="lg" variant="ghost" className="mt-4 w-full" onClick={sample}>
                  Try it with a sample room
                </Button>
              </div>
            </div>
            {error && <p className="rounded-xl bg-bad/10 p-3 text-sm text-bad">{error}</p>}
          </div>
        )}

        {phase === 'capturing' && !stream.current && (
          <div className="mt-6">
            <p className="font-semibold">
              Taking photo {shots.length} of {TARGETS.length}…
            </p>
            <div className="mt-3 grid grid-cols-8 gap-1">
              {shots.map((s, k) => (
                <ShotThumb key={k} image={s.image} />
              ))}
            </div>
          </div>
        )}

        {phase === 'stitching' && (
          <div className="mt-8">
            <p className="font-semibold">Stitching {shots.length} photos into a 360° image…</p>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-snow">
              <div className="h-full bg-pine transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          </div>
        )}

        {phase === 'done' && result && scene && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-2 text-ok">
              <Check /> <span className="font-semibold">Your 360° photo is ready. Drag to look around.</span>
            </div>
            <div className="overflow-hidden rounded-3xl bg-pine">
              <LazyTour sceneId="capture" scene={scene} className="h-[380px] sm:h-[460px]" />
            </div>
            <img src={result.url} alt="360° photo, flattened" className="w-full rounded-2xl ring-1 ring-line" />
            <label className="block rounded-2xl bg-snow p-4 text-sm">
              <span className="font-semibold">Lens width: {fov}°</span> <span className="text-muted">(if edges don't line up, adjust and stitch again)</span>
              <input type="range" min={50} max={85} value={fov} onChange={(e) => setFov(Number(e.target.value))} className="mt-2 w-full accent-pine" />
              <Button size="sm" variant="ghost" className="mt-2" onClick={() => void finish(shots, yaw0, fov)}>
                <RotateCcw size={14} /> Stitch again
              </Button>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button size="lg" variant="lantern" onClick={useForRoom}>
                Use for a new room
              </Button>
              <a href={result.url} download="room-360.jpg" className="inline-flex h-12 items-center gap-2 rounded-full border border-line bg-snow px-6 font-semibold">
                <Download size={18} /> Save 360° photo
              </a>
              <Button size="lg" variant="quiet" onClick={() => (setResult(null), setPhase('intro'))}>
                Take again
              </Button>
            </div>
            <p className="text-xs text-muted">On a phone, "Save 360° photo" lets you move it to the laptop and upload it in Add a room there.</p>
          </div>
        )}
      </div>
    </div>
  )
}

function ShotThumb({ image }: { image: ImageData }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    c.width = image.width
    c.height = image.height
    c.getContext('2d')!.putImageData(image, 0, 0)
  }, [image])
  return <canvas ref={ref} className="aspect-[3/4] w-full rounded-md object-cover" />
}
