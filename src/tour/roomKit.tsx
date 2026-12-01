// Low-poly furniture kit for the 3D tours. Units are metres; +y is up and the
// camera starts looking down -z. Everything is simple boxes and cylinders
// with warm materials, so scenes stay fast on a school laptop.

import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'

export const C = {
  wall: '#ebe5da',
  wallDark: '#d9d0c1',
  ceiling: '#f4f0e8',
  oak: '#a07c55',
  walnut: '#6b4a33',
  linen: '#f5f1e8',
  pine: '#1e3a2f',
  pine2: '#2c5243',
  lantern: '#e3a23b',
  slate: '#26313a',
  stone: '#8d8a84',
  rug: '#c9b79a',
  brass: '#c79a4a',
  glass: '#bcd3d6',
}

type V3 = [number, number, number]

export function Box({ size, position, color, rotation, emissive, roughness = 0.8, metalness = 0 }: { size: V3; position: V3; color: string; rotation?: V3; emissive?: string; roughness?: number; metalness?: number }) {
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} emissive={emissive ?? '#000000'} emissiveIntensity={emissive ? 1 : 0} />
    </mesh>
  )
}

export function Cyl({ r, h, position, color, r2, segments = 20, emissive }: { r: number; h: number; position: V3; color: string; r2?: number; segments?: number; emissive?: string }) {
  return (
    <mesh position={position} castShadow>
      <cylinderGeometry args={[r2 ?? r, r, h, segments]} />
      <meshStandardMaterial color={color} roughness={0.7} emissive={emissive ?? '#000000'} emissiveIntensity={emissive ? 1.2 : 0} />
    </mesh>
  )
}

/** Painted Murree view used behind windows. Drawn once, shared. */
let viewTex: THREE.CanvasTexture | null = null
export function mountainTexture(): THREE.CanvasTexture {
  if (viewTex) return viewTex
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')!
  const sky = g.createLinearGradient(0, 0, 0, 512)
  sky.addColorStop(0, '#7fa6b5')
  sky.addColorStop(0.55, '#c8dadb')
  sky.addColorStop(1, '#e8eeec')
  g.fillStyle = sky
  g.fillRect(0, 0, 1024, 512)
  const ridge = (base: number, amp: number, color: string, seed: number) => {
    g.fillStyle = color
    g.beginPath()
    g.moveTo(0, 512)
    for (let x = 0; x <= 1024; x += 16) {
      const y = base - Math.abs(Math.sin(x * 0.006 + seed)) * amp - Math.sin(x * 0.021 + seed * 2) * amp * 0.25
      g.lineTo(x, y)
    }
    g.lineTo(1024, 512)
    g.fill()
  }
  ridge(250, 120, '#9db3b0', 1)
  g.fillStyle = '#f7f9f8'
  g.globalAlpha = 0.6
  ridge(170, 40, '#f7f9f8', 1.3)
  g.globalAlpha = 1
  ridge(330, 90, '#5f817a', 2.2)
  ridge(410, 60, '#2c5243', 3.1)
  g.fillStyle = '#1e3a2f'
  for (let i = 0; i < 70; i++) {
    const x = (i * 97) % 1024
    const h = 40 + ((i * 53) % 50)
    const y = 470 + ((i * 31) % 40)
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + 12, y - h)
    g.lineTo(x + 24, y)
    g.fill()
  }
  g.fillRect(0, 490, 1024, 22)
  viewTex = new THREE.CanvasTexture(c)
  viewTex.colorSpace = THREE.SRGBColorSpace
  return viewTex
}

/** Shell of a room: floor, ceiling and four walls facing inwards. */
export function RoomShell({ w, d, h = 2.8, floor = C.oak, wall = C.wall }: { w: number; d: number; h?: number; floor?: string; wall?: string }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color={floor} roughness={0.65} />
      </mesh>
      {/* floorboards */}
      {Array.from({ length: Math.floor(w / 0.3) }, (_, i) => (
        <mesh key={i} position={[-w / 2 + 0.3 * (i + 1), 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.008, d]} />
          <meshBasicMaterial color="#7d5f40" transparent opacity={0.35} />
        </mesh>
      ))}
      <mesh position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color={C.ceiling} />
      </mesh>
      <Wall position={[0, h / 2, -d / 2]} rotation={[0, 0, 0]} width={w} h={h} color={wall} />
      <Wall position={[0, h / 2, d / 2]} rotation={[0, Math.PI, 0]} width={w} h={h} color={wall} />
      <Wall position={[-w / 2, h / 2, 0]} rotation={[0, Math.PI / 2, 0]} width={d} h={h} color={wall} />
      <Wall position={[w / 2, h / 2, 0]} rotation={[0, -Math.PI / 2, 0]} width={d} h={h} color={wall} />
      {/* skirting */}
      <Box size={[w, 0.1, 0.02]} position={[0, 0.05, -d / 2 + 0.01]} color={C.walnut} />
      <Box size={[w, 0.1, 0.02]} position={[0, 0.05, d / 2 - 0.01]} color={C.walnut} />
      <Box size={[0.02, 0.1, d]} position={[-w / 2 + 0.01, 0.05, 0]} color={C.walnut} />
      <Box size={[0.02, 0.1, d]} position={[w / 2 - 0.01, 0.05, 0]} color={C.walnut} />
    </group>
  )
}

function Wall({ position, rotation, width, h, color }: { position: V3; rotation: V3; width: number; h: number; color: string }) {
  return (
    <mesh position={position} rotation={rotation} receiveShadow>
      <planeGeometry args={[width, h]} />
      <meshStandardMaterial color={color} roughness={0.95} />
    </mesh>
  )
}

/**
 * A window (or balcony door) in a wall, showing the Murree view.
 * `wall` says which wall: the view plane sits just inside it.
 */
export function Window({ position, rotationY = 0, w = 1.6, h = 1.4, door = false }: { position: V3; rotationY?: number; w?: number; h?: number; door?: boolean }) {
  const tex = useMemo(() => mountainTexture(), [])
  const f = 0.06
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0, 0.005]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <Box size={[w + f * 2, f, 0.08]} position={[0, h / 2 + f / 2, 0.03]} color={C.walnut} />
      <Box size={[w + f * 2, f, door ? 0.08 : 0.18]} position={[0, -h / 2 - f / 2, door ? 0.03 : 0.08]} color={C.walnut} />
      <Box size={[f, h, 0.08]} position={[-w / 2 - f / 2, 0, 0.03]} color={C.walnut} />
      <Box size={[f, h, 0.08]} position={[w / 2 + f / 2, 0, 0.03]} color={C.walnut} />
      <Box size={[0.04, h, 0.06]} position={[0, 0, 0.03]} color={C.walnut} />
      {door && <Box size={[w, 0.04, 0.03]} position={[0, -h / 2 + 0.9, 0.05]} color={C.slate} metalness={0.6} roughness={0.4} />}
      {/* curtains */}
      <Box size={[0.35, h + 0.3, 0.05]} position={[-w / 2 - 0.25, 0.05, 0.12]} color={C.pine2} />
      <Box size={[0.35, h + 0.3, 0.05]} position={[w / 2 + 0.25, 0.05, 0.12]} color={C.pine2} />
      {/* daylight spilling in */}
      <pointLight position={[0, 0, 0.8]} intensity={door ? 5 : 3} distance={5} color="#e8f0f2" />
    </group>
  )
}

export function Bed({ position, rotationY = 0, size = 'king' }: { position: V3; rotationY?: number; size?: 'king' | 'queen' | 'twin' }) {
  const w = size === 'king' ? 1.9 : size === 'queen' ? 1.6 : 1
  const l = 2.05
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Box size={[w + 0.1, 0.32, l]} position={[0, 0.16, 0]} color={C.walnut} />
      <Box size={[w, 0.22, l - 0.05]} position={[0, 0.43, 0]} color={C.linen} roughness={1} />
      <Box size={[w + 0.02, 0.06, l * 0.55]} position={[0, 0.56, 0.4]} color={C.pine} roughness={1} />
      <Box size={[w + 0.04, 0.03, 0.35]} position={[0, 0.6, 0.3]} color={C.lantern} roughness={1} />
      {size !== 'twin' ? (
        <>
          <Box size={[w * 0.42, 0.14, 0.4]} position={[-w * 0.24, 0.62, -l / 2 + 0.3]} color="#ffffff" roughness={1} />
          <Box size={[w * 0.42, 0.14, 0.4]} position={[w * 0.24, 0.62, -l / 2 + 0.3]} color="#ffffff" roughness={1} />
        </>
      ) : (
        <Box size={[w * 0.8, 0.14, 0.4]} position={[0, 0.62, -l / 2 + 0.3]} color="#ffffff" roughness={1} />
      )}
      <Box size={[w + 0.2, 1.1, 0.08]} position={[0, 0.55, -l / 2 - 0.04]} color={C.walnut} />
      <Box size={[w + 0.05, 0.7, 0.04]} position={[0, 0.72, -l / 2 + 0.01]} color="#8a6a4f" />
    </group>
  )
}

export function Nightstand({ position, lamp = true }: { position: V3; lamp?: boolean }) {
  return (
    <group position={position}>
      <Box size={[0.5, 0.5, 0.42]} position={[0, 0.25, 0]} color={C.walnut} />
      <Box size={[0.42, 0.02, 0.02]} position={[0, 0.3, 0.215]} color={C.brass} metalness={0.7} />
      {lamp && <Lamp position={[0, 0.5, 0]} />}
    </group>
  )
}

export function Lamp({ position, tall = false }: { position: V3; tall?: boolean }) {
  const stem = tall ? 1.45 : 0.32
  return (
    <group position={position}>
      <Cyl r={0.07} h={0.03} position={[0, 0.015, 0]} color={C.brass} />
      <Cyl r={0.015} h={stem} position={[0, stem / 2, 0]} color={C.brass} />
      <Cyl r={0.17} r2={0.11} h={0.22} position={[0, stem + 0.08, 0]} color="#fff3d6" emissive="#ffcf7a" />
      <pointLight position={[0, stem + 0.05, 0]} intensity={tall ? 4 : 2.2} distance={tall ? 5 : 3.5} color="#ffc977" decay={1.6} />
    </group>
  )
}

export function Sofa({ position, rotationY = 0, w = 2, color = C.pine2 }: { position: V3; rotationY?: number; w?: number; color?: string }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Box size={[w, 0.42, 0.9]} position={[0, 0.21, 0]} color={color} roughness={1} />
      <Box size={[w, 0.5, 0.2]} position={[0, 0.62, -0.35]} color={color} roughness={1} />
      <Box size={[0.18, 0.6, 0.9]} position={[-w / 2 + 0.09, 0.3, 0]} color={color} roughness={1} />
      <Box size={[0.18, 0.6, 0.9]} position={[w / 2 - 0.09, 0.3, 0]} color={color} roughness={1} />
      <Box size={[0.4, 0.35, 0.12]} position={[-w / 4, 0.6, -0.22]} rotation={[0.2, 0.1, 0]} color={C.lantern} roughness={1} />
      <Box size={[0.4, 0.35, 0.12]} position={[w / 4, 0.6, -0.22]} rotation={[0.2, -0.1, 0]} color={C.linen} roughness={1} />
    </group>
  )
}

export function Armchair({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  return <Sofa position={position} rotationY={rotationY} w={0.95} color={C.lantern} />
}

export function Tv({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Box size={[1.3, 0.76, 0.05]} position={[0, 0, 0]} color="#111518" roughness={0.3} />
      <mesh position={[0, 0, 0.027]}>
        <planeGeometry args={[1.22, 0.68]} />
        <meshBasicMaterial color="#1d2b33" />
      </mesh>
    </group>
  )
}

export function Rug({ position, w, d, color = C.rug }: { position: V3; w: number; d: number; color?: string }) {
  return (
    <group position={position}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color={color} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
        <ringGeometry args={[Math.min(w, d) * 0.28, Math.min(w, d) * 0.3, 48]} />
        <meshStandardMaterial color={C.pine} roughness={1} />
      </mesh>
    </group>
  )
}

export function Desk({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Box size={[1.2, 0.05, 0.55]} position={[0, 0.75, 0]} color={C.walnut} />
      <Box size={[0.05, 0.75, 0.5]} position={[-0.57, 0.375, 0]} color={C.walnut} />
      <Box size={[0.05, 0.75, 0.5]} position={[0.57, 0.375, 0]} color={C.walnut} />
      <Box size={[0.45, 0.05, 0.45]} position={[0, 0.45, 0.55]} color={C.pine} />
      <Box size={[0.45, 0.5, 0.05]} position={[0, 0.72, 0.77]} color={C.pine} />
      <Box size={[0.3, 0.02, 0.22]} position={[0.3, 0.78, 0]} color="#fff" />
    </group>
  )
}

export function Wardrobe({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Box size={[1.2, 2.2, 0.6]} position={[0, 1.1, 0]} color={C.walnut} />
      <Box size={[0.01, 2.1, 0.01]} position={[0, 1.1, 0.305]} color="#3e2a1c" />
      <Box size={[0.03, 0.25, 0.03]} position={[-0.07, 1.15, 0.32]} color={C.brass} metalness={0.7} />
      <Box size={[0.03, 0.25, 0.03]} position={[0.07, 1.15, 0.32]} color={C.brass} metalness={0.7} />
    </group>
  )
}

export function Door({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Box size={[0.95, 2.1, 0.05]} position={[0, 1.05, 0]} color="#8a6a4f" />
      <Box size={[0.8, 0.85, 0.01]} position={[0, 1.5, 0.03]} color="#7d5f45" />
      <Box size={[0.8, 0.85, 0.01]} position={[0, 0.55, 0.03]} color="#7d5f45" />
      <Cyl r={0.03} h={0.05} position={[0.36, 1.0, 0.05]} color={C.brass} />
    </group>
  )
}

export function Plant({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <Cyl r={0.17} r2={0.2} h={0.35} position={[0, 0.175, 0]} color="#5b4636" />
      <mesh position={[0, 0.75, 0]} castShadow>
        <coneGeometry args={[0.32, 0.9, 7]} />
        <meshStandardMaterial color={C.pine2} roughness={1} />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <coneGeometry args={[0.22, 0.6, 7]} />
        <meshStandardMaterial color={C.pine} roughness={1} />
      </mesh>
    </group>
  )
}

export function Painting({ position, rotationY = 0, w = 1, h = 0.7 }: { position: V3; rotationY?: number; w?: number; h?: number }) {
  const tex = useMemo(() => mountainTexture(), [])
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Box size={[w + 0.08, h + 0.08, 0.04]} position={[0, 0, 0]} color={C.brass} metalness={0.5} roughness={0.5} />
      <mesh position={[0, 0, 0.022]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

export function Heater({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {Array.from({ length: 8 }, (_, i) => (
        <Box key={i} size={[0.07, 0.55, 0.08]} position={[-0.28 + i * 0.08, 0.4, 0]} color="#f2f2ef" roughness={0.4} />
      ))}
    </group>
  )
}

export function CoffeeTable({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <Cyl r={0.45} h={0.05} position={[0, 0.42, 0]} color={C.walnut} segments={32} />
      <Cyl r={0.05} h={0.4} position={[0, 0.2, 0]} color={C.slate} />
      <Cyl r={0.06} r2={0.05} h={0.1} position={[0.12, 0.5, 0.05]} color="#f5f1e8" />
    </group>
  )
}

/** Stone fireplace with a flickering fire. */
export function Fireplace({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  const light = useRef<THREE.PointLight>(null)
  const flame = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const f = 0.85 + Math.sin(t * 11) * 0.08 + Math.sin(t * 17.3) * 0.06
    if (light.current) light.current.intensity = 6 * f
    if (flame.current) flame.current.scale.y = f
  })
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Box size={[1.6, 1.3, 0.5]} position={[0, 0.65, 0]} color={C.stone} roughness={1} />
      <Box size={[1.8, 0.1, 0.6]} position={[0, 1.33, 0.03]} color={C.walnut} />
      <Box size={[0.9, 0.7, 0.3]} position={[0, 0.45, 0.12]} color="#1a1512" />
      <mesh ref={flame} position={[0, 0.38, 0.2]}>
        <coneGeometry args={[0.22, 0.45, 8]} />
        <meshBasicMaterial color="#ffb347" toneMapped={false} />
      </mesh>
      <Box size={[0.6, 0.08, 0.12]} position={[0, 0.17, 0.2]} rotation={[0, 0.3, 0]} color={C.walnut} />
      <pointLight ref={light} position={[0, 0.5, 0.6]} color="#ff9a3d" distance={6} intensity={6} decay={1.5} />
      <Box size={[1.6, 1.5, 0.4]} position={[0, 2.05, -0.05]} color="#9a968f" roughness={1} />
    </group>
  )
}

export function Group({ children, position, rotationY = 0 }: { children: ReactNode; position?: V3; rotationY?: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {children}
    </group>
  )
}
