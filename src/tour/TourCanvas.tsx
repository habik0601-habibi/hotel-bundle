// The 360° room tour: the guest stands in the room and drags to look
// around. Hotspots open a card; "Book this room" jumps to the calendar.

import { PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CalendarCheck, Hand, Move3d, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import * as THREE from 'three'
import type { RoomTypeId } from '../domain/types'
import { cx } from '../ui/kit'
import { Mountains } from '../ui/Mountains'
import { scenes, type HotspotDef, type SceneId } from './scenes'

interface View {
  yaw: number
  pitch: number
  fov: number
  idle: boolean
}

const PITCH = (35 * Math.PI) / 180

function webglAvailable(): boolean {
  if (typeof window === 'undefined') return false
  if (new URLSearchParams(location.search).has('nowebgl')) return false
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

function Look({ view, eye }: { view: React.MutableRefObject<View>; eye: [number, number, number] }) {
  const { camera } = useThree()
  useEffect(() => {
    camera.position.set(...eye)
  }, [camera, eye])
  useFrame((_, dt) => {
    const v = view.current
    if (v.idle) v.yaw += dt * 0.07
    camera.rotation.set(v.pitch, v.yaw, 0, 'YXZ')
    const cam = camera as THREE.PerspectiveCamera
    if (Math.abs(cam.fov - v.fov) > 0.01) {
      cam.fov += (v.fov - cam.fov) * Math.min(1, dt * 10)
      cam.updateProjectionMatrix()
    }
  })
  return null
}

/** Moves each hotspot button to where its 3D point lands on screen, every frame. */
function Projector({ hotspots, pins }: { hotspots: HotspotDef[]; pins: React.MutableRefObject<(HTMLElement | null)[]> }) {
  const { camera, size } = useThree()
  const v = useMemo(() => new THREE.Vector3(), [])
  const fwd = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    camera.getWorldDirection(fwd)
    hotspots.forEach((h, i) => {
      const el = pins.current[i]
      if (!el) return
      v.set(...h.position)
      const ahead = v.clone().sub(camera.position).dot(fwd) > 0.2
      v.project(camera)
      const visible = ahead && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1
      el.style.opacity = visible ? '1' : '0'
      el.style.pointerEvents = visible ? 'auto' : 'none'
      el.style.transform = `translate(-50%, -50%) translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px)`
    })
  })
  return null
}

function HotspotPin({ h, active, onSelect, pinRef }: { h: HotspotDef; active: boolean; onSelect: () => void; pinRef: (el: HTMLElement | null) => void }) {
  const book = h.action?.kind === 'book'
  return (
    <button
      ref={pinRef}
      onClick={onSelect}
      onPointerDown={(e) => e.stopPropagation()}
      style={{ opacity: 0 }}
      className={cx(
        'absolute top-0 left-0 z-10 flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-semibold whitespace-nowrap shadow-lg transition-opacity',
        book ? 'bg-lantern text-slate' : 'bg-snow/90 text-slate backdrop-blur',
        active && 'ring-2 ring-snow',
      )}
    >
      <span className={cx('relative grid size-6 place-items-center rounded-full', book ? 'bg-pine text-lantern' : 'bg-pine text-snow')}>
        {book ? <CalendarCheck size={13} /> : <span className="size-2 rounded-full bg-lantern" />}
        <span className="absolute inset-0 animate-ping rounded-full bg-lantern/50 motion-reduce:hidden" />
      </span>
      {h.label}
    </button>
  )
}

export function TourCanvas({
  sceneId,
  onBook,
  onGoto,
  compact = false,
  className,
}: {
  sceneId: SceneId
  onBook?: (typeId: RoomTypeId) => void
  onGoto?: (sceneId: SceneId) => void
  compact?: boolean
  className?: string
}) {
  const scene = scenes[sceneId] ?? scenes.deluxe!
  const [gl] = useState(webglAvailable)
  const [dpr, setDpr] = useState(1.5)
  const [selected, setSelected] = useState<HotspotDef | null>(null)
  const [touched, setTouched] = useState(false)
  const view = useRef<View>({ yaw: scene.yaw ?? 0, pitch: -0.05, fov: 70, idle: true })
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const pins = useRef<(HTMLElement | null)[]>([])

  useEffect(() => {
    view.current = { yaw: scene.yaw ?? 0, pitch: -0.05, fov: 70, idle: true }
    setSelected(null)
    setTouched(false)
  }, [scene])

  const Room = useMemo(() => scene.render, [scene])

  if (!gl) {
    return (
      <div className={cx('relative overflow-hidden', className ?? 'h-[340px] sm:h-[460px]')}>
        <Mountains className="absolute inset-0 h-full w-full" />
        {!compact && <div className="absolute inset-x-0 bottom-0 bg-pine/80 p-3 text-center text-sm text-snow">3D tour needs WebGL, which this browser has turned off.</div>}
      </div>
    )
  }

  const down = (e: RPointerEvent) => {
    if (compact) return
    drag.current = { x: e.clientX, y: e.clientY, moved: false }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  const move = (e: RPointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moved && Math.hypot(dx, dy) < 4) return
    d.moved = true
    d.x = e.clientX
    d.y = e.clientY
    const v = view.current
    v.idle = false
    v.yaw += dx * 0.005
    v.pitch = THREE.MathUtils.clamp(v.pitch + dy * 0.004, -PITCH, PITCH)
    if (!touched) setTouched(true)
  }
  const up = () => {
    drag.current = null
  }
  const wheel = (e: React.WheelEvent) => {
    if (compact) return
    view.current.fov = THREE.MathUtils.clamp(view.current.fov + e.deltaY * 0.03, 50, 80)
    view.current.idle = false
  }

  const act = (h: HotspotDef) => {
    if (h.action?.kind === 'book') onBook?.(h.action.typeId)
    else if (h.action?.kind === 'goto') onGoto?.(h.action.sceneId)
  }

  return (
    <div
      className={cx('relative overflow-hidden select-none', compact ? 'pointer-events-none' : 'cursor-grab active:cursor-grabbing', className ?? 'h-[340px] sm:h-[460px]')}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onWheel={wheel}
      role="img"
      aria-label={`3D tour of the ${scene.title}. Drag to look around.`}
    >
      <Canvas dpr={dpr} camera={{ fov: 70, near: 0.05, far: 200, position: scene.eye }} gl={{ antialias: true }} shadows={false}>
        <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(Math.min(2, window.devicePixelRatio))} />
        <color attach="background" args={[scene.outdoor ? '#9fbcc4' : '#2a2520']} />
        <ambientLight intensity={scene.outdoor ? 1.2 : 0.55} color="#fff6e8" />
        <hemisphereLight args={['#dfe8ea', '#6b4a33', scene.outdoor ? 0.9 : 0.45]} />
        <Look view={view} eye={scene.eye} />
        <Room />
        {!compact && <Projector hotspots={scene.hotspots} pins={pins} />}
      </Canvas>
      {!compact &&
        scene.hotspots.map((h, i) => (
          <HotspotPin key={`${scene.id}-${h.id}`} h={h} pinRef={(el) => (pins.current[i] = el)} active={selected?.id === h.id} onSelect={() => (h.action ? act(h) : setSelected(h))} />
        ))}

      {!compact && (
        <>
          <div className="pointer-events-none absolute top-3 left-3 flex gap-2">
            <span className="flex items-center gap-1.5 rounded-full bg-lantern px-3 py-1 text-xs font-bold text-slate">
              <Move3d size={14} /> 360°
            </span>
            <span className="rounded-full bg-slate/70 px-3 py-1 text-xs font-semibold text-snow backdrop-blur">{scene.title}</span>
          </div>
          {!touched && (
            <div className="pointer-events-none absolute right-3 bottom-3 flex items-center gap-1.5 rounded-full bg-slate/70 px-3 py-1.5 text-xs font-semibold text-snow backdrop-blur">
              <Hand size={14} /> Drag to explore
            </div>
          )}
          {selected && (
            <div className="absolute bottom-3 left-3 max-w-xs rounded-2xl bg-snow p-4 shadow-xl" onPointerDown={(e) => e.stopPropagation()}>
              <button className="absolute top-2 right-2 rounded-full p-1 text-muted hover:bg-mist" onClick={() => setSelected(null)} aria-label="Close">
                <X size={16} />
              </button>
              <div className="pr-6 font-display text-lg font-semibold">{selected.label}</div>
              <p className="mt-1 text-sm text-muted">{selected.detail}</p>
            </div>
          )}
        </>
      )}
    </div>
  )
}
