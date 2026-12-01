// Owner: add rooms the way a real hotel does. Either more rooms of a kind
// that already exists (e.g. a new Deluxe room 209), or a new kind of room
// with its price, details, room numbers and a 360° tour made from photos.

import { ArrowLeft, ArrowRight, CalendarCheck, Camera, CheckCircle2, ImagePlus, MapPin, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { deleteImage, getImage, putImage } from '../../core/blobs'
import { CAPTURE_KEY } from './CapturePage'
import { makeId } from '../../core/ids'
import { formatPKR } from '../../domain/pricing'
import { addRooms, createRoomType, floorOf, parseRoomNumbers } from '../../domain/rooms'
import type { TourHotspot } from '../../domain/types'
import { act, useHotel } from '../../state/hotel'
import { buildPanorama, type BuiltPanorama } from '../../tour/buildPanorama'
import { sceneFromTour } from '../../tour/customScenes'
import { LazyTour } from '../../tour/LazyTour'
import { defaultCoverage, facing, isEquirect } from '../../tour/panoMath'
import { Badge, Button, Card, cx, Field, inputCls } from '../../ui/kit'

type Mode = 'existing' | 'new'

const FAIL_TEXT: Record<string, string> = {
  invalid: 'Check the room details: name, a whole-rupee price of at least Rs 1,000, 1–10 guests, a size of 5–500 m² and a 360° photo.',
  'duplicate-name': 'A room type with this name already exists.',
  'no-rooms': 'Add at least one room number.',
  'invalid-number': 'Room numbers must be 3 or 4 digits, like 204 or 1204.',
  'unknown-type': 'That room type no longer exists.',
}

/** Room numbers box with live checks against the rooms the hotel already has. */
function RoomNumbers({ text, onText, ready, onReady }: { text: string; onText: (t: string) => void; ready: boolean; onReady: (v: boolean) => void }) {
  const rooms = useHotel((s) => s.rooms)
  const types = useHotel((s) => s.roomTypes)
  const parsed = text.trim() ? parseRoomNumbers(text) : null
  return (
    <div className="space-y-3">
      <Field label="Room numbers" hint="Separate with commas, or give a range: 209, 210 or 211-214. The floor comes from the number (204 is on floor 2).">
        <input className={inputCls} value={text} onChange={(e) => onText(e.target.value)} placeholder="e.g. 401, 402" />
      </Field>
      {parsed && !parsed.ok && <p className="text-sm text-bad">Use 3 or 4 digit numbers like 204, and ranges of up to 50 rooms.</p>}
      {parsed?.ok && (
        <ul className="flex flex-wrap gap-2">
          {parsed.numbers.map((n) => {
            const taken = rooms.find((r) => r.number === n)
            return (
              <li key={n} className={cx('rounded-xl px-3 py-2 text-sm', taken ? 'bg-bad/10 text-bad' : 'bg-snow')}>
                <span className="tabular font-display text-lg font-semibold">{n}</span>{' '}
                <span className="text-xs">{taken ? `already exists (${types.find((t) => t.id === taken.typeId)?.name})` : `floor ${floorOf(n)}`}</span>
              </li>
            )
          })}
        </ul>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={ready} onChange={(e) => onReady(e.target.checked)} className="size-4 accent-pine" />
        Ready for guests now (otherwise the rooms start as "Maintenance" until you mark them clean)
      </label>
    </div>
  )
}

export function AddRoomPage() {
  const types = useHotel((s) => s.roomTypes)
  const [params] = useSearchParams()
  const fromCapture = params.get('from') === 'capture'
  const [mode, setMode] = useState<Mode>(fromCapture ? 'new' : 'existing')
  const [done, setDone] = useState<{ title: string; typeId: string; numbers: string[] } | null>(null)

  if (done) {
    return (
      <Card className="mx-auto max-w-xl p-8 text-center">
        <CheckCircle2 className="mx-auto text-ok" size={40} />
        <h2 className="mt-3 text-3xl font-semibold">{done.title}</h2>
        <p className="mt-2 text-muted">
          Room{done.numbers.length > 1 ? 's' : ''} {done.numbers.join(', ')} {done.numbers.length > 1 ? 'are' : 'is'} now on the website, in the calendar and at reception.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link to={`/rooms/${done.typeId}`} target="_blank" className="rounded-full bg-pine px-5 py-2.5 font-semibold text-snow">
            See it on the website
          </Link>
          <Link to="/owner/rooms" className="rounded-full border border-line bg-snow px-5 py-2.5 font-semibold">
            Room grid
          </Link>
          <Button variant="quiet" onClick={() => setDone(null)}>
            Add another
          </Button>
        </div>
      </Card>
    )
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            ['existing', 'More rooms of an existing type', `For example a new Deluxe room 209. Uses that type's price and tour.`],
            ['new', 'A new kind of room', 'New name, price and details, its room numbers, and a 360° tour from your photos.'],
          ] as const
        ).map(([m, title, text]) => (
          <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m} className={cx('rounded-3xl border-2 p-5 text-left', mode === m ? 'border-pine bg-snow' : 'border-transparent bg-snow/60')}>
            <div className="font-display text-xl font-semibold">{title}</div>
            <div className="mt-1 text-sm text-muted">{text}</div>
          </button>
        ))}
      </div>
      {mode === 'existing' ? <ExistingTypeForm types={types} onDone={setDone} /> : <NewTypeForm onDone={setDone} fromCapture={fromCapture} />}
    </div>
  )
}

function ExistingTypeForm({ types, onDone }: { types: { id: string; name: string; nightly: number }[]; onDone: (d: { title: string; typeId: string; numbers: string[] }) => void }) {
  const [typeId, setTypeId] = useState(types[0]?.id ?? '')
  const [text, setText] = useState('')
  const [ready, setReady] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    const p = parseRoomNumbers(text)
    if (!p.ok) return setError(FAIL_TEXT['invalid-number'])
    const r = await act((d) => addRooms(d, typeId, p.numbers, ready))
    if (r.ok) onDone({ title: 'Rooms added', typeId, numbers: p.numbers })
    else setError(r.reason === 'duplicate-number' ? `Room ${r.number} already exists. Pick another number.` : FAIL_TEXT[r.reason])
  }
  return (
    <Card className="space-y-4 p-5">
      <Field label="Room type">
        <select className={inputCls} value={typeId} onChange={(e) => setTypeId(e.target.value)}>
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}, {formatPKR(t.nightly)} a night
            </option>
          ))}
        </select>
      </Field>
      <RoomNumbers text={text} onText={(t) => (setText(t), setError(null))} ready={ready} onReady={setReady} />
      {error && <p className="rounded-xl bg-bad/10 p-3 text-sm text-bad">{error}</p>}
      <Button size="lg" onClick={save} disabled={!text.trim()}>
        Add rooms
      </Button>
    </Card>
  )
}

interface Photo {
  id: string
  file: File
  url: string
  w: number
  h: number
}

function NewTypeForm({ onDone, fromCapture }: { onDone: (d: { title: string; typeId: string; numbers: string[] }) => void; fromCapture?: boolean }) {
  const [name, setName] = useState('')
  const [nightly, setNightly] = useState('16000')
  const [maxGuests, setMaxGuests] = useState('3')
  const [bed, setBed] = useState('King bed')
  const [size, setSize] = useState('30')
  const [view, setView] = useState('Mountain view')
  const [features, setFeatures] = useState('Free WiFi, Room heater, Smart TV')
  const [blurb, setBlurb] = useState('')
  const [text, setText] = useState('')
  const [ready, setReady] = useState(true)

  const [photos, setPhotos] = useState<Photo[]>([])
  const [overlap, setOverlap] = useState(0.2)
  const [coverage, setCoverage] = useState(180)
  const [built, setBuilt] = useState<(BuiltPanorama & { url: string }) | null>(null)
  const [building, setBuilding] = useState(false)
  const [hotspots, setHotspots] = useState<TourHotspot[]>([])
  const [pending, setPending] = useState<{ u: number; v: number } | null>(null)
  const [label, setLabel] = useState('')
  const [detail, setDetail] = useState('')
  const [isBook, setIsBook] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const single360 = photos.length === 1 && isEquirect(photos[0])

  // Free object URLs when photos or the built panorama go away.
  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), [photos])
  useEffect(
    () => () => {
      if (built) URL.revokeObjectURL(built.url)
    },
    [built],
  )

  const addFiles = async (list: FileList | File[] | null) => {
    if (!list) return
    const next = [...photos]
    for (const file of [...list].slice(0, 4 - photos.length)) {
      if (!file.type.startsWith('image/')) continue
      const bmp = await createImageBitmap(file)
      next.push({ id: makeId('ph'), file, url: URL.createObjectURL(file), w: bmp.width, h: bmp.height })
      bmp.close()
    }
    setPhotos(next)
    setCoverage(defaultCoverage(next, overlap))
    setBuilt(null)
    setHotspots([])
  }
  // A photo just made on the Capture screen comes straight in.
  const took = useRef(false)
  useEffect(() => {
    if (!fromCapture || took.current) return
    took.current = true
    void getImage(CAPTURE_KEY).then((b) => b && addFiles([new File([b], 'captured-360.jpg', { type: 'image/jpeg' })]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromCapture])

  const move = (i: number, d: -1 | 1) => {
    const next = [...photos]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    setPhotos(next)
    setBuilt(null)
  }
  const remove = (i: number) => {
    const next = photos.filter((_, j) => j !== i)
    setPhotos(next)
    setCoverage(next.length ? defaultCoverage(next, overlap) : 180)
    setBuilt(null)
    setHotspots([])
  }

  const make = async () => {
    setBuilding(true)
    setError(null)
    try {
      const b = await buildPanorama(
        photos.map((p) => p.file),
        { overlap, coverageDeg: coverage },
      )
      setBuilt({ ...b, url: URL.createObjectURL(b.blob) })
    } catch {
      setError("Those photos couldn't be joined. Try JPG or PNG photos from a phone camera.")
    }
    setBuilding(false)
  }

  const yaw = facing(0.5)
  const draft = useMemo(() => (built ? sceneFromTour('draft', name.trim() || 'New room', { image: built.url, yaw, hotspots }) : null), [built, name, hotspots, yaw])

  const addHotspot = () => {
    if (!pending || !label.trim()) return
    setHotspots([...hotspots, { id: makeId('hs'), label: label.trim(), detail: detail.trim(), u: pending.u, v: pending.v, book: isBook || undefined }])
    setPending(null)
    setLabel('')
    setDetail('')
    setIsBook(false)
  }

  const hasBook = hotspots.some((h) => h.book)

  const save = async () => {
    setError(null)
    const p = parseRoomNumbers(text)
    if (!p.ok) return setError(FAIL_TEXT['invalid-number'])
    if (!built) return setError('Make the 360° photo first.')
    setSaving(true)
    const key = `pano:${makeId('room')}`
    await putImage(key, built.blob)
    const r = await act((d) =>
      createRoomType(
        d,
        {
          name,
          nightly: Number(nightly),
          maxGuests: Number(maxGuests),
          bed,
          sizeM2: Number(size),
          view,
          features: features.split(','),
          blurb,
          tour: { image: `idb:${key}`, yaw, hotspots },
          thumb: built.thumb,
        },
        p.numbers,
        ready,
      ),
    )
    setSaving(false)
    if (r.ok) onDone({ title: `${r.type.name} added`, typeId: r.type.id, numbers: p.numbers })
    else {
      await deleteImage(key)
      setError(r.reason === 'duplicate-number' ? `Room ${r.number} already exists. Pick another number.` : FAIL_TEXT[r.reason])
    }
  }

  return (
    <div className="space-y-5">
      <Card className="grid gap-4 p-5 md:grid-cols-2">
        <h2 className="text-xl font-semibold md:col-span-2">1. About this room</h2>
        <Field label="Name guests will see">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Honeymoon Suite" />
        </Field>
        <Field label="Price per night (Rs)">
          <input className={inputCls} inputMode="numeric" value={nightly} onChange={(e) => setNightly(e.target.value.replace(/\D/g, ''))} />
        </Field>
        <Field label="Maximum guests">
          <input className={inputCls} inputMode="numeric" value={maxGuests} onChange={(e) => setMaxGuests(e.target.value.replace(/\D/g, ''))} />
        </Field>
        <Field label="Size (m²)">
          <input className={inputCls} inputMode="numeric" value={size} onChange={(e) => setSize(e.target.value.replace(/\D/g, ''))} />
        </Field>
        <Field label="Beds">
          <input className={inputCls} value={bed} onChange={(e) => setBed(e.target.value)} />
        </Field>
        <Field label="View">
          <input className={inputCls} value={view} onChange={(e) => setView(e.target.value)} />
        </Field>
        <Field label="Features" hint="Separate with commas.">
          <input className={inputCls} value={features} onChange={(e) => setFeatures(e.target.value)} />
        </Field>
        <Field label="Short description">
          <input className={inputCls} value={blurb} onChange={(e) => setBlurb(e.target.value)} placeholder="One sentence for the room page" />
        </Field>
      </Card>

      <Card className="p-5">
        <h2 className="mb-3 text-xl font-semibold">2. Which rooms are this type?</h2>
        <RoomNumbers text={text} onText={(t) => (setText(t), setError(null))} ready={ready} onReady={setReady} />
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="text-xl font-semibold">3. 360° photo of the room</h2>
        <p className="text-sm text-muted">
          Best: one photo from your phone's <b>Panorama</b> or <b>360°</b> mode, taken from the middle of the room. Or take 2–4 normal photos standing in one spot, turning to the right each time, so each photo
          overlaps the last by about a fifth. Hold the phone level.
        </p>

        <div className="flex flex-wrap gap-3">
          {photos.map((p, i) => (
            <figure key={p.id} className="w-40 overflow-hidden rounded-2xl bg-snow ring-1 ring-line">
              <img src={p.url} alt={`Photo ${i + 1}`} className="h-24 w-full object-cover" />
              <figcaption className="flex items-center justify-between px-2 py-1 text-xs">
                <span>
                  {i + 1}. {p.w}×{p.h}
                </span>
                <span className="flex">
                  <button aria-label="Move left" disabled={i === 0} onClick={() => move(i, -1)} className="p-1 disabled:opacity-25">
                    <ArrowLeft size={14} />
                  </button>
                  <button aria-label="Move right" disabled={i === photos.length - 1} onClick={() => move(i, 1)} className="p-1 disabled:opacity-25">
                    <ArrowRight size={14} />
                  </button>
                  <button aria-label="Remove photo" onClick={() => remove(i)} className="p-1 text-bad">
                    <X size={14} />
                  </button>
                </span>
              </figcaption>
            </figure>
          ))}
          {photos.length < 4 && (
            <label className="flex h-32 w-40 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line bg-snow text-center text-sm">
              <ImagePlus className="text-pine" />
              {photos.length ? 'Add another photo' : 'Add photos'}
              <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => (void addFiles(e.target.files), (e.target.value = ''))} />
            </label>
          )}
        </div>

        <Link to="/capture" className="inline-flex items-center gap-2 rounded-full bg-pine px-4 py-2 text-sm font-semibold text-snow">
          <Camera size={16} /> Capture with phone (guided 360°)
        </Link>

        {photos.length > 0 && !single360 && (
          <div className="grid gap-4 rounded-2xl bg-mist p-4 sm:grid-cols-2">
            {photos.length > 1 && (
              <label className="text-sm">
                <span className="font-semibold">Overlap between photos: {Math.round(overlap * 100)}%</span>
                <input type="range" min={0} max={0.4} step={0.01} value={overlap} onChange={(e) => (setOverlap(Number(e.target.value)), setBuilt(null))} className="mt-2 w-full accent-pine" />
              </label>
            )}
            <label className="text-sm">
              <span className="font-semibold">How far around the room the photos reach: {coverage}°</span>
              <input type="range" min={60} max={360} step={5} value={coverage} onChange={(e) => (setCoverage(Number(e.target.value)), setBuilt(null))} className="mt-2 w-full accent-pine" />
            </label>
          </div>
        )}
        {single360 && <Badge tone="ok">This is already a full 360° photo</Badge>}

        {photos.length > 0 && (
          <Button onClick={make} disabled={building}>
            {building ? 'Making the 360° photo…' : built ? 'Make it again' : 'Make 360° photo'}
          </Button>
        )}

        {built && draft && (
          <div className="space-y-3">
            <img src={built.url} alt="The 360° photo, flattened" className="w-full rounded-2xl ring-1 ring-line" />
            <div className="overflow-hidden rounded-3xl bg-pine">
              <LazyTour sceneId="draft" scene={draft} onPick={(u, v) => setPending({ u, v })} className="h-[380px] sm:h-[460px]" />
            </div>
            <p className="flex items-center gap-1.5 text-sm text-muted">
              <MapPin size={15} /> Drag to look around. <b>Click</b> on the bed, window, TV or anything worth pointing out to add a marker there.
            </p>
            {pending && (
              <div className="grid gap-3 rounded-2xl bg-lantern/15 p-4 sm:grid-cols-[1fr_1fr_auto]">
                <input autoFocus className={inputCls} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Marker name, e.g. King bed" />
                <input className={inputCls} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="One line about it (optional)" />
                <div className="flex gap-2">
                  <Button onClick={addHotspot} disabled={!label.trim()}>
                    Add marker
                  </Button>
                  <Button variant="ghost" onClick={() => setPending(null)}>
                    Cancel
                  </Button>
                </div>
                <label className="flex items-center gap-2 text-sm sm:col-span-3">
                  <input
                    type="checkbox"
                    checked={isBook}
                    onChange={(e) => {
                      setIsBook(e.target.checked)
                      if (e.target.checked && !label.trim()) setLabel('Book this room')
                    }}
                    className="size-4 accent-pine"
                  />
                  This is the "Book this room" button (takes guests to the calendar)
                </label>
              </div>
            )}
            {hotspots.length > 0 && (
              <ul className="space-y-2">
                {hotspots.map((h) => (
                  <li key={h.id} className="flex items-center gap-3 rounded-xl bg-snow px-3 py-2 text-sm">
                    {h.book ? <CalendarCheck size={16} className="text-lantern-2" /> : <MapPin size={16} className="text-pine" />}
                    <span className="flex-1">
                      <b>{h.label}</b> {h.detail && <span className="text-muted">— {h.detail}</span>}
                    </span>
                    <button aria-label={`Remove ${h.label}`} onClick={() => setHotspots(hotspots.filter((x) => x.id !== h.id))} className="p-1 text-bad">
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!hasBook && <p className="text-sm text-warn">Tip: add a "Book this room" marker so guests can book straight from the tour.</p>}
          </div>
        )}
      </Card>

      {error && <p className="rounded-xl bg-bad/10 p-3 text-sm text-bad">{error}</p>}
      <Button size="lg" variant="lantern" onClick={save} disabled={saving || !built || !name.trim() || !text.trim()}>
        {saving ? 'Saving…' : 'Add this room type to the hotel'}
      </Button>
      <p className="text-xs text-muted">The 360° photo is kept in this browser (demo storage), so it shows on this computer.</p>
    </div>
  )
}
