// Guest ID photos are too big for localStorage, so they go in IndexedDB.
// If IndexedDB is blocked (some private windows), fall back to memory:
// the photo then lasts until the page reloads.

const DB = 'hotel-bundle'
const STORE = 'images'
const memory = new Map<string, Blob>()

let dbPromise: Promise<IDBDatabase | null> | null = null
function db(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null)
      const req = indexedDB.open(DB, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return dbPromise
}

export async function imagesPersist(): Promise<boolean> {
  return (await db()) !== null
}

function run<T>(d: IDBDatabase, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = fn(d.transaction(STORE, mode).objectStore(STORE))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function putImage(key: string, blob: Blob): Promise<void> {
  const d = await db()
  if (!d) return void memory.set(key, blob)
  await run(d, 'readwrite', (s) => s.put(blob, key))
}

export async function getImage(key: string): Promise<Blob | null> {
  const d = await db()
  if (!d) return memory.get(key) ?? null
  return ((await run(d, 'readonly', (s) => s.get(key))) as Blob | undefined) ?? null
}

export async function deleteImage(key: string): Promise<void> {
  memory.delete(key)
  const d = await db()
  if (d) await run(d, 'readwrite', (s) => s.delete(key))
}

/** Shrink a camera photo so its longest side is at most `maxSide` px (JPEG). */
export async function downscaleImage(file: Blob, maxSide = 1000): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale)
  const h = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode failed'))), 'image/jpeg', 0.8))
}
