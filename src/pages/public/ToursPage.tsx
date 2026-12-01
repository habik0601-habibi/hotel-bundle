import { CalendarCheck, CornerDownRight } from 'lucide-react'
import { useNavigate, useParams } from 'react-router'
import { LazyTour } from '../../tour/LazyTour'
import { scenes, type SceneId } from '../../tour/scenes'
import { cx } from '../../ui/kit'

const ORDER: SceneId[] = ['standard', 'deluxe', 'suite', 'lobby', 'pool']

export function ToursPage() {
  const { sceneId } = useParams()
  const navigate = useNavigate()
  const current: SceneId = ORDER.includes(sceneId as SceneId) ? (sceneId as SceneId) : 'deluxe'
  const scene = scenes[current]

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <h1 className="text-4xl font-semibold">Walk around before you book</h1>
      <p className="mt-1 text-muted">Drag to look around. Tap the markers to learn more.</p>

      <nav className="mt-5 flex flex-wrap gap-2" aria-label="Choose a space">
        {ORDER.map((id) => (
          <button
            key={id}
            onClick={() => navigate(`/tours/${id}`)}
            aria-current={id === current}
            className={cx('rounded-full px-4 py-2 text-sm font-semibold', id === current ? 'bg-pine text-snow' : 'bg-snow text-slate hover:bg-mist-2')}
          >
            {scenes[id].title}
          </button>
        ))}
      </nav>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="overflow-hidden rounded-[28px] bg-pine">
          <LazyTour sceneId={current} className="h-[420px] sm:h-[560px]" onBook={(t) => navigate(`/rooms/${t}#dates`)} onGoto={(s) => navigate(`/tours/${s}`)} />
        </div>
        <aside>
          <h2 className="text-2xl font-semibold">{scene.title}</h2>
          <ul className="mt-3 space-y-3">
            {scene.hotspots.map(({ action: a, ...h }) => (
              <li key={h.id} className="rounded-2xl bg-snow p-4">
                {a?.kind === 'book' ? (
                  <button onClick={() => navigate(`/rooms/${a.typeId}#dates`)} className="flex items-center gap-2 font-semibold text-pine">
                    <CalendarCheck size={16} /> {h.label}
                  </button>
                ) : a?.kind === 'goto' ? (
                  <button onClick={() => navigate(`/tours/${a.sceneId}`)} className="flex items-center gap-2 font-semibold text-pine">
                    <CornerDownRight size={16} /> {h.label}
                  </button>
                ) : (
                  <>
                    <div className="font-semibold">{h.label}</div>
                    <p className="mt-0.5 text-sm text-muted">{h.detail}</p>
                  </>
                )}
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  )
}
