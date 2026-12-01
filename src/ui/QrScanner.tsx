// Webcam QR scanner for the reception desk (booking QR or room QR), plus a
// box to type or paste a code when there is no camera.

import jsQR from 'jsqr'
import { Camera, CameraOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button, inputCls } from './kit'

export type Scan = { kind: 'booking'; code: string } | { kind: 'stay'; token: string }

export function parseScan(text: string): Scan | null {
  const t = text.trim()
  const stay = t.match(/\/stay\/([a-z2-9]{10})\/?$/i)
  if (stay) return { kind: 'stay', token: stay[1].toLowerCase() }
  const code = t.replace(/^AHB:/i, '').toUpperCase()
  if (/^AH-[A-Z2-9]{6}$/.test(code)) return { kind: 'booking', code }
  return null
}

export function QrScanner({ onResult }: { onResult: (s: Scan) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [on, setOn] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [bad, setBad] = useState(false)
  const done = useRef(onResult)
  done.current = onResult

  useEffect(() => {
    if (!on) return
    let raf = 0
    let stream: MediaStream | null = null
    let alive = true
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (!alive || !video.current) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        video.current.srcObject = stream
        await video.current.play()
        const tick = () => {
          const v = video.current
          if (!alive || !v) return
          if (v.readyState >= 2 && v.videoWidth) {
            const w = 480
            const h = Math.round((v.videoHeight / v.videoWidth) * w)
            canvas.width = w
            canvas.height = h
            ctx.drawImage(v, 0, 0, w, h)
            const qr = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })
            const parsed = qr && parseScan(qr.data)
            if (parsed) {
              setOn(false)
              done.current(parsed)
              return
            }
          }
          raf = requestAnimationFrame(tick)
        }
        tick()
      } catch {
        setError('No camera available. Type the booking code instead.')
        setOn(false)
      }
    })()
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [on])

  return (
    <div className="space-y-3">
      {on ? (
        <div className="relative overflow-hidden rounded-2xl bg-slate">
          <video ref={video} muted playsInline className="aspect-video w-full object-cover" />
          <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-lantern/80" />
          <Button variant="ghost" size="sm" className="absolute top-2 right-2" onClick={() => setOn(false)}>
            <CameraOff size={15} /> Stop
          </Button>
        </div>
      ) : (
        <Button variant="primary" onClick={() => (setError(null), setOn(true))}>
          <Camera size={16} /> Scan with camera
        </Button>
      )}
      {error && <p className="text-sm text-warn">{error}</p>}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const p = parseScan(typed)
          setBad(!p)
          if (p) {
            setTyped('')
            onResult(p)
          }
        }}
      >
        <input className={inputCls} value={typed} onChange={(e) => (setTyped(e.target.value), setBad(false))} placeholder="Or type a code, e.g. AH-7K2Q9M" aria-label="Booking code" />
        <Button type="submit" variant="ghost">
          Open
        </Button>
      </form>
      {bad && <p className="text-sm text-bad">That isn't a booking code or room QR.</p>}
    </div>
  )
}
