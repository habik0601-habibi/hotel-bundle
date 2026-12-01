import { Flame, MapPin, Utensils, Waves } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { formatPKR } from '../../domain/pricing'
import { useHotel } from '../../state/hotel'
import { LazyTour } from '../../tour/LazyTour'

/** The live 3D Deluxe Room, slowly turning behind the headline. */
function HeroBackdrop() {
  return (
    <div className="absolute inset-0">
      <LazyTour sceneId="deluxe" compact className="h-full w-full" />
    </div>
  )
}

const FACILITIES: { icon: typeof Waves; title: string; text: string }[] = [
  { icon: Waves, title: 'Heated indoor pool', text: 'Swim at 30°C while it snows outside, open 7 am to 10 pm.' },
  { icon: Flame, title: 'Bonfire nights', text: 'Chai, music and a fire on the terrace when the evenings turn cold.' },
  { icon: Utensils, title: 'Restaurant & room service', text: 'Karahi, daal, parathas and chai, ordered from your room QR.' },
  { icon: MapPin, title: 'Ten minutes to Mall Road', text: 'Close to the action, far enough to hear the wind in the trees.' },
]

const FAQ: [string, string][] = [
  ['What time is check-in and check-out?', 'Check-in from 2 pm, check-out by 12 pm. Book direct and late checkout until 2 pm is free.'],
  ['Can I check in before I arrive?', 'Yes. After booking you can upload your CNIC or passport online, so at reception it takes one tap.'],
  ['How do I order room service?', 'Every room has a QR code. Scan it with your phone camera to order food, ask for towels or water, call staff and get the WiFi password.'],
  ['Is parking available?', 'Yes, free parking for one car per room.'],
]

function Section({ id, title, intro, children }: { id?: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section id={id} className="mx-auto mt-20 max-w-6xl scroll-mt-20 px-4 sm:px-6">
      <h2 className="text-3xl font-semibold sm:text-4xl">{title}</h2>
      {intro && <p className="mt-2 max-w-2xl text-lg text-muted">{intro}</p>}
      <div className="mt-8">{children}</div>
    </section>
  )
}

export function HomePage() {
  const types = useHotel((s) => s.roomTypes)
  return (
    <div>
      <section className="relative isolate flex min-h-[92vh] items-end overflow-hidden bg-pine text-snow">
        <HeroBackdrop />
        <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-pine/95 via-pine/65 to-pine/5 max-md:bg-linear-to-t max-md:from-pine/95 max-md:via-pine/70 max-md:to-pine/20" />
        <div className="relative mx-auto w-full max-w-6xl px-4 pt-28 pb-14 sm:px-6 sm:pb-20">
          <h1 className="max-w-3xl text-5xl leading-[1.02] font-semibold sm:text-7xl">Walk through your room before you book it.</h1>
          <p className="mt-5 max-w-xl text-lg text-snow/85">
            Aurora Heights is an eighteen-room hill hotel in Murree. Take the 3D tour, pick your dates, add breakfast or an airport pickup, and book direct for 10% off.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/tours/deluxe" className="rounded-full bg-lantern px-6 py-3 font-semibold text-slate hover:bg-lantern-2 hover:text-snow">
              Start the 3D tour
            </Link>
            <Link to="/rooms/deluxe#dates" className="rounded-full border border-snow/40 px-6 py-3 font-semibold hover:bg-snow/10">
              Check dates
            </Link>
          </div>
        </div>
      </section>

      <Section title="Three ways to stay" intro="Every room has a heater, fast WiFi and a QR code for room service.">
        <div className="grid gap-5 md:grid-cols-3">
          {types.map((t) => (
            <article key={t.id} className="flex flex-col overflow-hidden rounded-[28px] border border-line bg-snow">
              <div className="relative h-40 overflow-hidden">
                <img src={t.thumb ?? `/tours/thumbs/${t.sceneId}.jpg`} alt={`${t.name}, photographed inside`} loading="lazy" className="h-full w-full object-cover" />
                <span className="absolute top-3 left-3 rounded-full bg-snow/90 px-3 py-1 text-xs font-semibold text-pine">{t.sizeM2} m²</span>
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="text-2xl font-semibold">{t.name}</h3>
                <p className="mt-1 text-sm text-muted">{t.bed}, up to {t.maxGuests} guests. {t.view}.</p>
                <div className="tabular mt-4 font-display text-2xl font-semibold text-pine">
                  {formatPKR(t.nightly)} <span className="font-sans text-sm font-normal text-muted">a night</span>
                </div>
                <div className="mt-auto flex gap-2 pt-5">
                  <Link to={`/tours/${t.sceneId}`} className="flex-1 rounded-full border border-line py-2.5 text-center text-sm font-semibold hover:border-pine">
                    3D tour
                  </Link>
                  <Link to={`/rooms/${t.id}#dates`} className="flex-1 rounded-full bg-pine py-2.5 text-center text-sm font-semibold text-snow hover:bg-pine-2">
                    Check dates
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </Section>

      <Section id="offers" title="Book direct, get more" intro="The same room costs less here than on booking sites, and comes with extras they can't offer.">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ['10% off every night', 'Taken off your room price automatically when you book on this website.'],
            ['Free breakfast', 'Parathas, eggs, chai and fruit every morning of your stay.'],
            ['Free late checkout', 'Keep your room until 2 pm on the day you leave.'],
          ].map(([t, d]) => (
            <div key={t} className="rounded-[28px] bg-pine p-6 text-snow">
              <div className="font-display text-2xl font-semibold text-lantern">{t}</div>
              <p className="mt-2 text-snow/80">{d}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Around the hotel">
        <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {FACILITIES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-snow text-pine">
                <Icon size={22} />
              </span>
              <div>
                <h3 className="text-xl font-semibold">{title}</h3>
                <p className="mt-1 text-muted">{text}</p>
              </div>
            </div>
          ))}
        </div>
        <Link to="/tours/lobby" className="mt-6 inline-block py-2 font-semibold text-pine underline underline-offset-4">
          Tour the lobby lounge and heated pool in 3D
        </Link>
      </Section>

      <Section title="Before you come">
        <dl className="divide-y divide-line rounded-[28px] border border-line bg-snow">
          {FAQ.map(([q, a]) => (
            <div key={q} className="p-5">
              <dt className="font-semibold">{q}</dt>
              <dd className="mt-1 text-muted">{a}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  )
}
