// The two shared spaces: the lobby and the rooftop pool.

import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Box, C, Cyl, Fireplace, Lamp, mountainTexture, Painting, Plant, RoomShell, Rug, Sofa, Window } from './roomKit'

const H = Math.PI / 2

function Chandelier({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <Cyl r={0.02} h={0.8} position={[0, 0.4, 0]} color={C.brass} />
      <mesh rotation={[H, 0, 0]}>
        <torusGeometry args={[0.7, 0.03, 8, 40]} />
        <meshStandardMaterial color={C.brass} metalness={0.7} roughness={0.35} />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * 0.7, 0.08, Math.sin(a) * 0.7]}>
            <sphereGeometry args={[0.07, 12, 12]} />
            <meshBasicMaterial color="#ffd89a" toneMapped={false} />
          </mesh>
        )
      })}
      <pointLight intensity={10} distance={12} color="#ffcf88" decay={1.4} />
    </group>
  )
}

export function Lobby() {
  // 10 x 10, 4 m high
  return (
    <group>
      <RoomShell w={10} d={10} h={4} floor="#8e7255" wall="#e6ddcd" />
      {/* reception desk */}
      <Box size={[3.6, 1.1, 0.8]} position={[0, 0.55, -3.9]} color={C.walnut} />
      <Box size={[3.8, 0.06, 0.95]} position={[0, 1.13, -3.85]} color={C.stone} roughness={0.5} />
      <Box size={[3.4, 0.1, 0.02]} position={[0, 0.85, -3.49]} color={C.lantern} emissive="#e3a23b" />
      <Box size={[4.6, 1.2, 0.08]} position={[0, 2.5, -4.95]} color={C.pine} />
      <Box size={[3.2, 0.12, 0.02]} position={[0, 2.5, -4.9]} color={C.lantern} emissive="#e3a23b" />
      <Lamp position={[-1.4, 1.16, -3.9]} />
      <Box size={[0.5, 0.35, 0.05]} position={[0.9, 1.33, -3.75]} rotation={[-0.3, 0, 0]} color={C.slate} />
      <Chandelier position={[0, 3.1, 0]} />
      {/* fireplace lounge on the left */}
      <Fireplace position={[-4.7, 0, 0.5]} rotationY={H} />
      <Sofa position={[-2.6, 0, 2.3]} rotationY={Math.PI} w={2.4} />
      <Sofa position={[-2.6, 0, -1.3]} w={2.4} color={C.lantern} />
      <Rug position={[-2.8, 0, 0.5]} w={3.4} d={3} color="#b9a383" />
      <Cyl r={0.5} h={0.06} position={[-2.7, 0.42, 0.5]} color={C.walnut} />
      <Cyl r={0.06} h={0.42} position={[-2.7, 0.21, 0.5]} color={C.slate} />
      {/* windows on the right */}
      <Window position={[4.99, 1.9, -1.8]} rotationY={-H} w={2.2} h={2.4} />
      <Window position={[4.99, 1.9, 1.8]} rotationY={-H} w={2.2} h={2.4} />
      <Sofa position={[3.6, 0, 0]} rotationY={-H} w={2.2} color={C.pine2} />
      <Painting position={[-3, 2.4, -4.97]} w={1.4} h={0.9} />
      <Plant position={[-4.3, 0, -4.3]} />
      <Plant position={[4.3, 0, -4.3]} />
      <Plant position={[4.3, 0, 4.2]} />
      {/* luggage */}
      <Box size={[0.45, 0.65, 0.25]} position={[1.9, 0.33, -2.6]} color={C.pine2} />
      <Box size={[0.38, 0.5, 0.22]} position={[2.35, 0.25, -2.5]} color={C.lantern} />
      {/* lift doors */}
      <Box size={[1.4, 2.3, 0.05]} position={[3.2, 1.15, -4.96]} color="#9aa3a4" metalness={0.6} roughness={0.35} />
      <Box size={[0.02, 2.3, 0.06]} position={[3.2, 1.15, -4.93]} color={C.slate} />
    </group>
  )
}

function Water({ w, d, position }: { w: number; d: number; position: [number, number, number] }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    g.fillStyle = '#3f9db0'
    g.fillRect(0, 0, 256, 256)
    g.strokeStyle = 'rgba(255,255,255,0.35)'
    g.lineWidth = 3
    for (let i = 0; i < 18; i++) {
      g.beginPath()
      const y = (i * 37) % 256
      g.moveTo(0, y)
      for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x * 0.08 + i) * 6)
      g.stroke()
    }
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(w / 2, d / 2)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [w, d])
  const mesh = useRef<THREE.Mesh>(null)
  useFrame((_, dt) => {
    tex.offset.x += dt * 0.03
    tex.offset.y += dt * 0.015
    if (mesh.current) mesh.current.position.y = position[1] + Math.sin(performance.now() / 900) * 0.006
  })
  return (
    <mesh ref={mesh} position={position} rotation={[-H, 0, 0]}>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial map={tex} roughness={0.1} metalness={0.1} transparent opacity={0.92} />
    </mesh>
  )
}

function Lounger({ position, rotationY = 0 }: { position: [number, number, number]; rotationY?: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Box size={[0.7, 0.08, 1.4]} position={[0, 0.35, 0.2]} color="#f2efe8" />
      <Box size={[0.7, 0.08, 0.7]} position={[0, 0.55, -0.6]} rotation={[0.6, 0, 0]} color="#f2efe8" />
      <Box size={[0.72, 0.3, 1.9]} position={[0, 0.15, 0]} color={C.walnut} />
      <Box size={[0.4, 0.05, 0.3]} position={[0, 0.41, 0.6]} color={C.lantern} />
    </group>
  )
}

function Umbrella({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <Cyl r={0.03} h={2.3} position={[0, 1.15, 0]} color={C.walnut} />
      <mesh position={[0, 2.3, 0]}>
        <coneGeometry args={[1.3, 0.5, 8, 1, true]} />
        <meshStandardMaterial color={C.pine} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

export function RooftopPool() {
  const tex = useMemo(() => {
    const t = mountainTexture().clone()
    t.wrapS = THREE.RepeatWrapping
    t.repeat.set(3, 1)
    t.needsUpdate = true
    return t
  }, [])
  return (
    <group>
      {/* panorama around the roof */}
      <mesh position={[0, 6, 0]}>
        <cylinderGeometry args={[40, 40, 30, 48, 1, true]} />
        <meshBasicMaterial map={tex} side={THREE.BackSide} toneMapped={false} />
      </mesh>
      <mesh position={[0, 20, 0]} rotation={[H, 0, 0]}>
        <circleGeometry args={[40, 48]} />
        <meshBasicMaterial color="#7fa6b5" side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-H, 0, 0]} position={[0, -9, 0]}>
        <circleGeometry args={[40, 48]} />
        <meshBasicMaterial color="#2c5243" />
      </mesh>
      <directionalLight position={[8, 12, 4]} intensity={2} color="#fff4e0" />
      {/* deck */}
      <mesh rotation={[-H, 0, 0]}>
        <planeGeometry args={[16, 14]} />
        <meshStandardMaterial color="#b9ad9b" roughness={0.9} />
      </mesh>
      {/* pool basin */}
      <Box size={[8.4, 0.16, 0.2]} position={[0, 0.08, -3.6]} color="#e8e2d6" />
      <Box size={[8.4, 0.16, 0.2]} position={[0, 0.08, 0.6]} color="#e8e2d6" />
      <Box size={[0.2, 0.16, 4.4]} position={[-4.1, 0.08, -1.5]} color="#e8e2d6" />
      <Box size={[0.2, 0.16, 4.4]} position={[4.1, 0.08, -1.5]} color="#e8e2d6" />
      <Water w={8} d={4} position={[0, 0.1, -1.5]} />
      {/* glass railing */}
      {[-7.9, 7.9].map((x) => (
        <mesh key={x} position={[x, 0.55, 0]} rotation={[0, H, 0]}>
          <planeGeometry args={[14, 1.1]} />
          <meshStandardMaterial color={C.glass} transparent opacity={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 0.55, -6.9]}>
        <planeGeometry args={[16, 1.1]} />
        <meshStandardMaterial color={C.glass} transparent opacity={0.3} />
      </mesh>
      <Box size={[16, 0.05, 0.06]} position={[0, 1.1, -6.9]} color={C.slate} metalness={0.6} />
      <Box size={[0.06, 0.05, 14]} position={[-7.9, 1.1, 0]} color={C.slate} metalness={0.6} />
      <Box size={[0.06, 0.05, 14]} position={[7.9, 1.1, 0]} color={C.slate} metalness={0.6} />
      {/* loungers and umbrellas */}
      {[-3.2, -1.6, 0].map((z) => (
        <Lounger key={`l${z}`} position={[-5.6, 0, z]} rotationY={-H} />
      ))}
      {[-3.2, -1.6, 0].map((z) => (
        <Lounger key={`r${z}`} position={[5.6, 0, z]} rotationY={H} />
      ))}
      <Umbrella position={[-6.6, 0, -0.8]} />
      <Umbrella position={[6.6, 0, -2.4]} />
      {/* bar counter and door back to the lobby */}
      <Box size={[2.6, 1.05, 0.7]} position={[-5.5, 0.52, 4.5]} color={C.walnut} />
      <Box size={[2.8, 0.06, 0.8]} position={[-5.5, 1.08, 4.5]} color={C.stone} />
      <Box size={[3, 2.6, 0.2]} position={[5, 1.3, 6.9]} color={C.wallDark} />
      <Box size={[1.1, 2.2, 0.05]} position={[5, 1.1, 6.78]} color="#8a6a4f" />
      <Plant position={[-7, 0, -6]} />
      <Plant position={[7, 0, -6]} />
      <Plant position={[7, 0, 5.5]} />
    </group>
  )
}
