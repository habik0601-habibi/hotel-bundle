// What each 3D tour contains: the room built from the kit, where the guest
// stands, and the hotspots they can click.

import type { JSX } from 'react'
import type { RoomTypeId } from '../domain/types'
import {
  Armchair,
  Bed,
  Box,
  C,
  CoffeeTable,
  Desk,
  Door,
  Fireplace,
  Heater,
  Lamp,
  Nightstand,
  Painting,
  Plant,
  RoomShell,
  Rug,
  Sofa,
  Tv,
  Wardrobe,
  Window,
} from './roomKit'
import { Lobby, RooftopPool } from './PlaceScenes'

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
}

const H = Math.PI / 2

function StandardRoom() {
  // 4 m wide (x), 5 m deep (z)
  return (
    <group>
      <RoomShell w={4} d={5} />
      <Bed position={[0, 0, -1.45]} size="queen" />
      <Nightstand position={[-1.15, 0, -2.2]} />
      <Nightstand position={[1.15, 0, -2.2]} />
      <Painting position={[0, 1.6, -2.48]} w={1.2} h={0.6} />
      <Window position={[-1.99, 1.45, -0.6]} rotationY={H} w={1.5} h={1.3} />
      <Heater position={[-1.95, 0, -0.6]} rotationY={H} />
      <Desk position={[1.65, 0, 0.6]} rotationY={-H} />
      <Tv position={[1.97, 1.45, 0.6]} rotationY={-H} />
      <Wardrobe position={[1.35, 0, 2.15]} rotationY={Math.PI} />
      <Door position={[-0.9, 0, 2.48]} rotationY={Math.PI} />
      <Rug position={[0, 0, 0.3]} w={1.8} d={1.2} />
      <Plant position={[-1.6, 0, 1.9]} />
    </group>
  )
}

function DeluxeRoom() {
  // 5 x 6 with a balcony door
  return (
    <group>
      <RoomShell w={5} d={6} wall="#e9e2d4" />
      <Bed position={[0.3, 0, -1.9]} size="king" />
      <Nightstand position={[-0.95, 0, -2.75]} />
      <Nightstand position={[1.55, 0, -2.75]} />
      <Painting position={[0.3, 1.65, -2.98]} w={1.4} h={0.7} />
      <Window position={[-2.49, 1.25, -0.9]} rotationY={H} w={1.8} h={2.1} door />
      <Window position={[-2.49, 1.5, 1.3]} rotationY={H} w={1.2} h={1.3} />
      <Sofa position={[-1.6, 0, 1.3]} rotationY={H} w={1.9} />
      <CoffeeTable position={[-0.7, 0, 1.3]} />
      <Lamp position={[-2.1, 0, 2.6]} tall />
      <Tv position={[2.47, 1.4, 0.4]} rotationY={-H} />
      <Box size={[0.45, 0.5, 1.8]} position={[2.27, 0.25, 0.4]} color={C.walnut} />
      <Armchair position={[1.5, 0, 1.9]} rotationY={-2.4} />
      <Wardrobe position={[1.8, 0, 2.65]} rotationY={Math.PI} />
      <Door position={[0, 0, 2.98]} rotationY={Math.PI} />
      <Rug position={[0.3, 0, -0.1]} w={2.6} d={1.6} />
      <Plant position={[-2.1, 0, -2.6]} />
    </group>
  )
}

function FamilySuite() {
  // 7 x 7: king bed zone left, twin beds right, lounge in front
  return (
    <group>
      <RoomShell w={7} d={7} h={3} wall="#ece4d6" />
      <Bed position={[-1.6, 0, -2.3]} size="king" />
      <Nightstand position={[-2.9, 0, -3.15]} />
      <Nightstand position={[-0.3, 0, -3.15]} />
      <Box size={[0.12, 2.2, 2.6]} position={[0.6, 1.1, -2.2]} color={C.walnut} />
      <Bed position={[1.6, 0, -2.4]} size="twin" />
      <Bed position={[2.85, 0, -2.4]} size="twin" />
      <Nightstand position={[2.22, 0, -3.2]} />
      <Window position={[2.2, 1.55, -3.49]} w={1.6} h={1.1} />
      <Painting position={[-1.6, 1.75, -3.48]} w={1.6} h={0.8} />
      <Fireplace position={[-3.25, 0, 0.6]} rotationY={H} />
      <Sofa position={[-0.8, 0, 1.8]} rotationY={Math.PI} w={2.4} />
      <Armchair position={[-1.9, 0, 0.2]} rotationY={0.9} />
      <CoffeeTable position={[-1.2, 0, 0.9]} />
      <Rug position={[-1.4, 0, 0.9]} w={2.8} d={2.2} />
      <Window position={[3.49, 1.4, 0.8]} rotationY={-H} w={2.6} h={1.6} />
      <Tv position={[3.47, 1.5, -1.1]} rotationY={-H} />
      <Lamp position={[2.9, 0, 2.9]} tall />
      <Wardrobe position={[-2.6, 0, 3.15]} rotationY={Math.PI} />
      <Door position={[1.2, 0, 3.48]} rotationY={Math.PI} />
      <Plant position={[3, 0, 2]} />
    </group>
  )
}

export const scenes: Record<SceneId, SceneDef> = {
  standard: {
    id: 'standard',
    title: 'Standard Room',
    eye: [0.2, 1.6, 1.4],
    render: StandardRoom,
    hotspots: [
      { id: 'bed', label: 'Queen bed', detail: 'Hotel-grade mattress, down duvet and two pillows each.', position: [0, 0.9, -1.4] },
      { id: 'window', label: 'Pine forest view', detail: 'Opens onto the pines. A heater sits under the window for cold nights.', position: [-1.9, 1.5, -0.6] },
      { id: 'tv', label: 'Smart TV and desk', detail: '43-inch Smart TV with Netflix and YouTube. Desk with plug points for laptops.', position: [1.9, 1.5, 0.6] },
      { id: 'book', label: 'Book this room', detail: 'Check live availability and book direct for 10% off.', position: [0.9, 1.3, -1.6], action: { kind: 'book', typeId: 'standard' } },
    ],
  },
  deluxe: {
    id: 'deluxe',
    title: 'Deluxe Room',
    eye: [0.3, 1.6, 1.6],
    render: DeluxeRoom,
    hotspots: [
      { id: 'bed', label: 'King bed', detail: 'A 6-foot king bed with walnut headboard and reading lamps on both sides.', position: [0.3, 0.95, -1.9] },
      { id: 'balcony', label: 'Mountain balcony', detail: 'Glass door onto a private balcony facing the hills. Best at sunrise.', position: [-2.4, 1.6, -0.9] },
      { id: 'sofa', label: 'Sofa corner', detail: 'A sofa by the window for chai and the view.', position: [-1.6, 0.9, 1.3] },
      { id: 'tv', label: 'Smart TV', detail: '50-inch Smart TV with streaming apps.', position: [2.4, 1.5, 0.4] },
      { id: 'book', label: 'Book this room', detail: 'Our most-booked room. See live dates and book direct.', position: [1.4, 1.3, -2.1], action: { kind: 'book', typeId: 'deluxe' } },
    ],
  },
  suite: {
    id: 'suite',
    title: 'Family Suite',
    eye: [0.6, 1.6, 2.2],
    yaw: 0.25,
    render: FamilySuite,
    hotspots: [
      { id: 'king', label: 'Main bedroom', detail: 'King bed for the parents, behind a walnut screen.', position: [-1.6, 0.95, -2.3] },
      { id: 'twins', label: 'Twin beds for kids', detail: 'Two single beds with their own window and lamp.', position: [2.2, 0.95, -2.4] },
      { id: 'fire', label: 'Fireplace', detail: 'A real log fire, lit by staff on request. Perfect for December.', position: [-3.1, 1.2, 0.6] },
      { id: 'lounge', label: 'Sitting lounge', detail: 'Sofa, armchair and coffee table for the whole family.', position: [-1.2, 0.9, 1.2] },
      { id: 'book', label: 'Book this room', detail: 'Room for five. Check dates and book direct.', position: [1.6, 1.4, -0.8], action: { kind: 'book', typeId: 'suite' } },
    ],
  },
  lobby: {
    id: 'lobby',
    title: 'Lobby',
    eye: [0.5, 1.65, 3.2],
    render: Lobby,
    hotspots: [
      { id: 'desk', label: 'Reception', detail: 'Open 24 hours. Show your booking QR here for one-tap check-in.', position: [0, 1.5, -3.9] },
      { id: 'fire', label: 'Fireside lounge', detail: 'Free chai by the fire every evening from 6 pm.', position: [-3.6, 1.3, 0.5] },
      { id: 'pool', label: 'Go up to the rooftop pool', detail: '', position: [3.2, 1.7, -4.6], action: { kind: 'goto', sceneId: 'pool' } },
      { id: 'room', label: 'See a Deluxe Room', detail: '', position: [3.6, 1.4, 0.2], action: { kind: 'goto', sceneId: 'deluxe' } },
    ],
  },
  pool: {
    id: 'pool',
    title: 'Rooftop pool',
    eye: [0, 1.9, 4.2],
    outdoor: true,
    render: RooftopPool,
    hotspots: [
      { id: 'water', label: 'Heated pool', detail: 'Kept at 30°C all winter. Open 7 am to 10 pm, towels by the door.', position: [0, 0.8, -1.5] },
      { id: 'loungers', label: 'Sun loungers', detail: 'Free for guests. Ask the bar for chai or fresh juice.', position: [-5.6, 1, -1.6] },
      { id: 'view', label: 'Valley view', detail: 'The highest pool deck on our side of Murree, facing the Galyat hills.', position: [0, 1.6, -6.8] },
      { id: 'lobby', label: 'Back to the lobby', detail: '', position: [5, 1.6, 6.6], action: { kind: 'goto', sceneId: 'lobby' } },
    ],
  },
}

export const ROOM_SCENES: SceneId[] = ['standard', 'deluxe', 'suite']
