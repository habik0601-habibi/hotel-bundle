// Tours for room types the owner added: their 360° photo lives in this
// browser's IndexedDB, and their hotspots are stored with the room type.

import { use } from 'react'
import { getImage } from '../core/blobs'
import type { RoomTour, RoomType } from '../domain/types'
import { useHotel } from '../state/hotel'
import { at, PanoSphere, scenes, type HotspotDef, type SceneDef, type SceneId } from './scenes'

const urlCache = new Map<string, Promise<string | null>>()

/**
 * 'idb:<key>' -> an object URL for the photo stored in this browser (made
 * once and kept for the session); normal URLs pass straight through.
 */
export function resolveImageUrl(image: string): Promise<string | null> {
  if (!image.startsWith('idb:')) return Promise.resolve(image)
  let p = urlCache.get(image)
  if (!p) {
    p = getImage(image.slice(4)).then((b) => (b ? URL.createObjectURL(b) : null))
    urlCache.set(image, p)
  }
  return p
}

function StoredPano({ image }: { image: string }) {
  const url = use(resolveImageUrl(image))
  return url ? <PanoSphere url={url} /> : null
}

export function tourHotspots(tour: RoomTour, typeId: string): HotspotDef[] {
  return tour.hotspots.map((h) => ({
    id: h.id,
    label: h.label,
    detail: h.detail,
    position: at(h.u, h.v),
    action: h.book ? { kind: 'book' as const, typeId } : undefined,
  }))
}

/** A tour scene for an owner-added room type (or a draft still being made). */
export function sceneFromTour(id: string, title: string, tour: RoomTour): SceneDef {
  return {
    id: id as SceneId,
    title,
    eye: [0, 0, 0],
    yaw: tour.yaw,
    render: () => <StoredPano image={tour.image} />,
    hotspots: tourHotspots(tour, id),
    thumb: '',
  }
}

const cache = new WeakMap<RoomType, SceneDef>()
const sceneOfType = (t: RoomType) => {
  let s = cache.get(t)
  if (!s && t.tour) {
    s = sceneFromTour(t.id, t.name, t.tour)
    cache.set(t, s)
  }
  return s
}

/** Built-in space or owner-added room type, by id. */
export function useSceneDef(id: string): SceneDef {
  const custom = useHotel((s) => s.roomTypes.find((t) => t.id === id && t.tour))
  if (id in scenes) return scenes[id as SceneId]
  return (custom && sceneOfType(custom)) ?? scenes.deluxe
}

/** Every space with a tour: built-in rooms, owner-added rooms, then lobby and pool. */
export function useTourList(): { id: string; title: string }[] {
  const custom = useHotel((s) => s.roomTypes.filter((t) => t.tour))
  return [
    ...(['standard', 'deluxe', 'suite'] as const).map((id) => ({ id, title: scenes[id].title })),
    ...custom.map((t) => ({ id: t.id, title: t.name })),
    ...(['lobby', 'pool'] as const).map((id) => ({ id, title: scenes[id].title })),
  ]
}
