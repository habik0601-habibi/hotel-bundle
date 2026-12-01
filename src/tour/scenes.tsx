// What each tour shows: a real 360° photograph of a space, where the guest
// starts looking, and the hotspots they can click.
//
// Photos: Poly Haven (polyhaven.com), CC0 public domain. See CREDITS below.
// Hotspots are placed by their position in the photo: u = 0..1 across the
// image (left to right), v = 0..1 down the image (top to bottom).

import { useTexture } from '@react-three/drei'
import type { JSX } from 'react'
import * as THREE from 'three'
import type { RoomTypeId } from '../domain/types'

export type SceneId = 'standard' | 'deluxe' | 'suite' | 'lobby' | 'pool'

export interface HotspotDef {
  id: string
  label: string
  detail: string
  position: [number, number, number]
  action?: { kind: 'book'; typeId: RoomTypeId } | { kind: 'goto'; sceneId: SceneId }
}

export interface SceneDef {
  id: SceneId
  title: string
  render: () => JSX.Element
  hotspots: HotspotDef[]
  eye: [number, number, number]
  /** Starting look direction (radians, 0 = towards -z). */
  yaw?: number
  outdoor?: boolean
  /** Card image for this space. */
  thumb: string
}

export const CREDITS: { scene: SceneId; photo: string; authors: string }[] = [
  { scene: 'standard', photo: 'Hotel Room', authors: 'Greg Zaal' },
  { scene: 'deluxe', photo: 'Relax Inn Seaview Suite', authors: 'Dario Barresi, Jenelle van Heerden' },
  { scene: 'suite', photo: 'Glasshouse Interior', authors: 'Dario Barresi' },
  { scene: 'lobby', photo: 'Lythwood Lounge', authors: 'Greg Zaal' },
  { scene: 'pool', photo: 'Indoor Pool', authors: 'Oliksiy Yakovlyev' },
]

const R = 10

/** Direction in the 3D view of a point in the photo (matches PanoSphere's mapping). */
export function at(u: number, v: number): [number, number, number] {
  const phi = u * Math.PI * 2
  const theta = v * Math.PI
  return [R * Math.cos(phi) * Math.sin(theta), R * Math.cos(theta), R * Math.sin(phi) * Math.sin(theta)]
}

/** Camera yaw that looks at column u of the photo. */
export const facing = (u: number) => {
  const phi = u * Math.PI * 2
  return Math.atan2(-Math.cos(phi), -Math.sin(phi))
}

/** The photo wrapped around the viewer on the inside of a sphere. */
function PanoSphere({ url }: { url: string }) {
  const tex = useTexture(url, (t) => {
    const x = t as THREE.Texture
    x.colorSpace = THREE.SRGBColorSpace
    x.anisotropy = 4
  })
  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[50, 96, 64]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  )
}

const pano = (file: string) => () => <PanoSphere url={`/tours/${file}.jpg`} />

const ORIGIN: [number, number, number] = [0, 0, 0]

export const scenes: Record<SceneId, SceneDef> = {
  standard: {
    id: 'standard',
    title: 'Standard Room',
    eye: ORIGIN,
    yaw: facing(0.66),
    render: pano('standard'),
    thumb: '/tours/thumbs/standard.jpg',
    hotspots: [
      { id: 'bed', label: 'Queen bed', detail: 'Hotel-grade mattress, crisp white linen and two pillows each.', position: at(0.82, 0.66) },
      { id: 'window', label: 'Window with blackout curtains', detail: 'Sheer and blackout curtains, so you choose between the morning light and a lie-in.', position: at(0.6, 0.44) },
      { id: 'desk', label: 'Smart TV and work desk', detail: 'Wall-mounted Smart TV and a full desk with plug points for laptops.', position: at(0.31, 0.47) },
      { id: 'chair', label: 'Reading chair', detail: 'A comfy armchair by the window for chai and a book.', position: at(0.45, 0.62) },
      { id: 'book', label: 'Book this room', detail: 'Check live availability and book direct for 10% off.', position: at(0.88, 0.5), action: { kind: 'book', typeId: 'standard' } },
    ],
  },
  deluxe: {
    id: 'deluxe',
    title: 'Deluxe Room',
    eye: ORIGIN,
    yaw: facing(0.64),
    render: pano('deluxe'),
    thumb: '/tours/thumbs/deluxe.jpg',
    hotspots: [
      { id: 'bed', label: 'King bed', detail: 'A king bed with reading lamps on both sides and a bench at its foot.', position: at(0.78, 0.64) },
      { id: 'balcony', label: 'Private balcony', detail: 'Sliding glass doors onto your own balcony with a view over the valley.', position: at(0.62, 0.53) },
      { id: 'lounger', label: 'Chaise lounge', detail: 'Stretch out with the balcony doors open.', position: at(0.27, 0.7) },
      { id: 'tv', label: 'Smart TV, fridge and tea corner', detail: 'Smart TV, mini fridge, microwave and a kettle with tea and coffee.', position: at(0.51, 0.45) },
      { id: 'book', label: 'Book this room', detail: 'Our most-booked room. See live dates and book direct.', position: at(0.84, 0.5), action: { kind: 'book', typeId: 'deluxe' } },
    ],
  },
  suite: {
    id: 'suite',
    title: 'Family Suite',
    eye: ORIGIN,
    yaw: facing(0.45),
    render: pano('suite'),
    thumb: '/tours/thumbs/suite.jpg',
    hotspots: [
      { id: 'beds', label: 'Beds for the whole family', detail: 'A king bed plus extra beds, so five can sleep comfortably.', position: at(0.4, 0.68) },
      { id: 'view', label: 'Wall of windows', detail: 'Floor-to-ceiling windows facing the hills, best at sunrise.', position: at(0.62, 0.45) },
      { id: 'stove', label: 'Wood stove', detail: 'A real wood-burning stove, lit by staff on request. Perfect for December.', position: at(0.955, 0.6) },
      { id: 'dining', label: 'Dining table', detail: 'Eat together in your suite: room service delivers here.', position: at(0.81, 0.6) },
      { id: 'book', label: 'Book this room', detail: 'Room for five. Check dates and book direct.', position: at(0.5, 0.52), action: { kind: 'book', typeId: 'suite' } },
    ],
  },
  lobby: {
    id: 'lobby',
    title: 'Lobby lounge',
    eye: ORIGIN,
    yaw: facing(0.7),
    render: pano('lobby'),
    thumb: '/tours/thumbs/lobby.jpg',
    hotspots: [
      { id: 'lounge', label: 'Fireside lounge', detail: 'Free chai by the fire every evening from 6 pm.', position: at(0.8, 0.6) },
      { id: 'garden', label: 'Garden windows', detail: 'Big windows onto the pine garden.', position: at(0.66, 0.45) },
      { id: 'reading', label: 'Reading room', detail: 'A quiet corner with books, board games and a warm rug.', position: at(0.14, 0.52) },
      { id: 'pool', label: 'Go to the heated pool', detail: '', position: at(0.42, 0.5), action: { kind: 'goto', sceneId: 'pool' } },
      { id: 'room', label: 'See a Deluxe Room', detail: '', position: at(0.92, 0.5), action: { kind: 'goto', sceneId: 'deluxe' } },
    ],
  },
  pool: {
    id: 'pool',
    title: 'Heated indoor pool',
    eye: ORIGIN,
    yaw: facing(0.53),
    render: pano('pool'),
    thumb: '/tours/thumbs/pool.jpg',
    hotspots: [
      { id: 'water', label: 'Heated pool', detail: 'Kept at 30°C all winter, so you can swim while it snows outside. Open 7 am to 10 pm.', position: at(0.56, 0.68) },
      { id: 'loungers', label: 'Loungers', detail: 'Free for guests. Ask for chai or fresh juice to be brought down.', position: at(0.18, 0.64) },
      { id: 'seating', label: 'Warm seating area', detail: 'Sofas at the far end for families watching the kids swim.', position: at(0.44, 0.54) },
      { id: 'lobby', label: 'Back to the lobby', detail: '', position: at(0.03, 0.48), action: { kind: 'goto', sceneId: 'lobby' } },
    ],
  },
}

export const ROOM_SCENES: SceneId[] = ['standard', 'deluxe', 'suite']
