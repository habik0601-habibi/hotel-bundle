// The product website for Hotel Bundle: what the system does, how it compares,
// and a link to the live demo hotel (Aurora Heights) that runs on it.

import {
  ArrowRight,
  BarChart3,
  BedDouble,
  CalendarCheck,
  Camera,
  ClipboardList,
  ConciergeBell,
  CreditCard,
  FileText,
  Gift,
  IdCard,
  MessageCircle,
  Package,
  QrCode,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  TriangleAlert,
  Users,
  Wifi,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { LazyTour } from '../../tour/LazyTour'
import { cx } from '../../ui/kit'

function BundleLogo({ light }: { light?: boolean }) {
  return (
    <Link to="/" className={cx('flex items-center gap-2.5', light ? 'text-snow' : 'text-slate')}>
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-pine text-snow">
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
          <rect x="3" y="3" width="8" height="8" rx="2" fill="currentColor" />
          <rect x="13" y="3" width="8" height="8" rx="2" fill="#e3a23b" />
          <rect x="3" y="13" width="8" height="8" rx="2" fill="#e3a23b" />
          <rect x="13" y="13" width="8" height="8" rx="2" fill="currentColor" />
        </svg>
      </span>
      <span className="font-display text-lg font-semibold">Hotel Bundle</span>
    </Link>
  )
}

const Eyebrow = ({ children }: { children: string }) => <p className="text-xs font-bold tracking-[0.16em] text-lantern-2 uppercase">{children}</p>

const CHAIN = [
  'Booked on the website: AH-4K2P9Q',
  'ID uploaded before arrival',
  '1-tap check-in, Room 204',
  'Tea ordered from the room QR',
  'Invoice sent on WhatsApp',
]

function Hero() {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-10 pb-20 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
      <div>
        <Eyebrow>Website · Booking · Reception · Room service · Owner dashboard</Eyebrow>
        <h1 className="mt-4 text-5xl leading-[1.05] font-semibold sm:text-6xl">
          One system for the <span className="text-lantern-2 italic">whole</span> hotel stay.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted">
          Hotel Bundle gives a small hotel its booking website with 360° room tours, online check-in, 1-tap reception, a QR in every room for
          service, a live staff board, invoices on WhatsApp and an owner dashboard. One booking flows through all of it.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/aurora" className="inline-flex h-12 items-center gap-2 rounded-full bg-pine px-6 font-semibold text-snow hover:bg-pine-2">
            Open the demo hotel <ArrowRight size={18} />
          </Link>
          <a href="#features" className="inline-flex h-12 items-center rounded-full border border-line bg-snow px-6 font-semibold hover:bg-mist">
            See every feature
          </a>
        </div>
        <p className="mt-4 text-sm text-muted">Runs in the browser on any phone or laptop. Nothing to install.</p>
      </div>

      <div className="overflow-hidden rounded-3xl border border-line bg-snow shadow-xl shadow-pine/10">
        <div className="flex items-center justify-between border-b border-line px-4 py-3 text-sm">
          <span className="font-semibold">Example · Deluxe Room, Aurora Heights</span>
          <span className="rounded-full bg-ok/10 px-2.5 py-0.5 text-xs font-semibold text-ok">2 rooms left</span>
        </div>
        <div className="relative h-[260px] bg-pine sm:h-[300px]">
          <LazyTour sceneId="deluxe" compact className="h-full w-full" />
          <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-slate/70 px-3 py-1 text-xs font-semibold text-snow">
            Drag to look around · real 360° photo
          </span>
        </div>
        <ol className="grid gap-2 p-4 text-sm sm:grid-cols-2">
          {CHAIN.map((c, i) => (
            <li key={c} className="flex items-start gap-2">
              <span className="tabular mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-pine text-[11px] font-bold text-snow">{i + 1}</span>
              {c}
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

const PROBLEMS = [
  { title: 'Six tools that never talk', text: 'A booking engine, a tour maker, a guest app, a front-desk system and a review tool, each with its own bill and its own login.' },
  { title: 'Or a register and WhatsApp', text: 'Most small hotels run on paper, phone calls and memory. Orders get lost, bills are added up by hand and nobody sees the numbers.' },
  { title: 'Commission to booking sites', text: 'Guests book through third-party sites because the hotel’s own website can’t show the room, the dates left or a better direct price.' },
]

function Problem() {
  return (
    <section className="bg-snow py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Eyebrow>The problem</Eyebrow>
        <h2 className="mt-3 max-w-2xl text-4xl font-semibold">A small hotel’s day is split across tools, paper and phone calls.</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {PROBLEMS.map((p) => (
            <div key={p.title} className="rounded-2xl border border-line p-6">
              <h3 className="text-xl font-semibold">{p.title}</h3>
              <p className="mt-2 text-muted">{p.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

type Feature = { icon: LucideIcon; title: string; text: string; try?: string }

const GROUPS: { stage: string; blurb: string; items: Feature[] }[] = [
  {
    stage: 'Discover and book',
    blurb: 'The hotel’s own website, built to win the direct booking.',
    items: [
      { icon: Camera, title: '360° room tours you can book from', text: 'Real 360° photos of every room, lobby and pool, with hotspots and a “Book this room” button inside the tour.', try: '/tours' },
      { icon: CalendarCheck, title: 'Live availability', text: 'Booked-out days crossed out and “N rooms left”, updated the moment anyone books. No double booking of the last room.', try: '/rooms/deluxe#dates' },
      { icon: Package, title: 'Build your stay', text: 'Breakfast, Islamabad pickup, late check-out, bonfire night, pool pass, extra bed: added with a running total.', try: '/rooms/deluxe#dates' },
      { icon: Tag, title: 'Direct-booking offers', text: 'Third-party price beside the direct price, with the discount and perks spelled out, plus promo codes.', try: '/aurora#offers' },
      { icon: CreditCard, title: 'Checkout in rupees', text: 'Price breakdown with sales tax, card, JazzCash, Easypaisa or pay at the hotel, and a 10-minute room hold while paying.' },
      { icon: QrCode, title: 'Booking code and QR', text: 'Every booking gets a code and a QR, and “My booking” finds it again by code and phone number.', try: '/my-booking' },
    ],
  },
  {
    stage: 'Arrive',
    blurb: 'Paperwork done before the guest reaches the desk.',
    items: [
      { icon: IdCard, title: 'Online check-in', text: 'Guests add co-guests, arrival time and a photo of their CNIC or passport from their phone before they travel.' },
      { icon: ScanLine, title: '1-tap reception', text: 'Scan the booking QR with the webcam, the desk suggests a clean room of the right type, and one tap checks the guest in.', try: '/desk' },
      { icon: ConciergeBell, title: 'Walk-ins at the desk', text: 'Guests without a booking are booked, checked in and given a room in the same screen.', try: '/desk' },
    ],
  },
  {
    stage: 'Stay',
    blurb: 'A QR in every room replaces the phone call to reception.',
    items: [
      { icon: QrCode, title: 'Room QR service page', text: 'Towels, water and toiletries free, a food menu with a cart and prices, and a “Call staff” button.' },
      { icon: Wifi, title: 'WiFi and house info', text: 'The WiFi name and password and the hotel’s house rules, on the guest’s phone.' },
      { icon: ClipboardList, title: 'Live staff board', text: 'New → On the way → Delivered, with a sound on each new order, filters for kitchen, housekeeping and maintenance.', try: '/staff' },
      { icon: TriangleAlert, title: '“Something not right?”', text: 'Guests report a problem privately during the stay, and the owner is alerted live so it is fixed before check-out.' },
    ],
  },
  {
    stage: 'Check out and feedback',
    blurb: 'The bill adds itself up.',
    items: [
      { icon: FileText, title: '1-click invoice', text: 'Nights, add-ons, room service, discount and tax already on the bill, with an invoice number, ready to print.' },
      { icon: MessageCircle, title: 'Invoice on WhatsApp', text: 'One button opens WhatsApp with the invoice summary written out for the guest’s number.' },
      { icon: Star, title: 'Honest feedback', text: 'Every guest is offered both a Google review and a private message to the owner. No review gating.' },
    ],
  },
  {
    stage: 'Run the hotel',
    blurb: 'The owner sees the business from anywhere.',
    items: [
      { icon: BarChart3, title: 'Owner dashboard', text: 'Occupancy, today’s income, arrivals and departures, a 30-day sales trend and the direct vs third-party mix.', try: '/owner' },
      { icon: BedDouble, title: 'Rooms and housekeeping', text: 'Every room by floor: vacant, occupied, needs cleaning or under maintenance. Check-outs create cleaning tasks.', try: '/owner/rooms' },
      { icon: Sparkles, title: 'Add a room with your phone', text: 'Type the room numbers and capture its 360° tour by turning in a circle; the phone’s motion sensor guides each shot.', try: '/owner/add-room' },
      { icon: Gift, title: 'Prices, offers and menu', text: 'Room prices, add-ons, promo codes, tax rate, WiFi and the food menu, all set by the owner.', try: '/owner/settings' },
      { icon: Wrench, title: 'Stock alerts', text: 'Towels, water and food stock go down with every order, with a warning when something runs low.' },
      { icon: Users, title: 'Staff and daily report', text: 'Who is on shift, who did which task, and a daily sales report.' },
    ],
  },
]

function Features() {
  const count = GROUPS.reduce((n, g) => n + g.items.length, 0)
  return (
    <section id="features" className="scroll-mt-20 py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Eyebrow>All in one</Eyebrow>
        <h2 className="mt-3 max-w-3xl text-4xl font-semibold">{count} features that hotels usually buy from five different vendors, in one system.</h2>
        <div className="mt-12 space-y-14">
          {GROUPS.map((g, gi) => (
            <div key={g.stage} className="grid gap-6 lg:grid-cols-[220px_1fr]">
              <div>
                <span className="tabular text-sm font-bold text-lantern-2">0{gi + 1}</span>
                <h3 className="mt-1 text-2xl font-semibold">{g.stage}</h3>
                <p className="mt-2 text-sm text-muted">{g.blurb}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {g.items.map((f) => (
                  <div key={f.title} className="flex flex-col rounded-2xl border border-line bg-snow p-5">
                    <f.icon className="text-pine" size={22} />
                    <h4 className="mt-3 font-semibold">{f.title}</h4>
                    <p className="mt-1.5 flex-1 text-sm text-muted">{f.text}</p>
                    {f.try && (
                      <Link to={f.try} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-pine hover:underline">
                        Try it <ArrowRight size={14} />
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

const FLOW = [
  { n: 'Website', t: 'The guest tours the room in 360° and books it direct.' },
  { n: 'Reception', t: 'The booking is waiting at the desk with the ID already uploaded.' },
  { n: 'Room QR', t: 'The room’s QR knows who is staying and adds orders to their bill.' },
  { n: 'Staff board', t: 'Orders reach the kitchen and housekeeping live, with a sound.' },
  { n: 'Invoice', t: 'Check-out has every night, add-on and order already on it.' },
  { n: 'Owner', t: 'Income, occupancy and feedback update as it happens.' },
]

function Flow() {
  return (
    <section id="how" className="scroll-mt-20 bg-pine py-20 text-snow">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <p className="text-xs font-bold tracking-[0.16em] text-lantern uppercase">How it works</p>
        <h2 className="mt-3 max-w-3xl text-4xl font-semibold">Not six apps stuck together. One booking that every screen shares.</h2>
        <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {FLOW.map((f, i) => (
            <li key={f.n} className="relative rounded-2xl bg-snow/8 p-5 ring-1 ring-snow/15">
              <span className="tabular text-sm font-bold text-lantern">{i + 1}</span>
              <h3 className="mt-1 text-lg font-semibold">{f.n}</h3>
              <p className="mt-1.5 text-sm text-snow/75">{f.t}</p>
            </li>
          ))}
        </ol>
        <div className="mt-12 grid gap-6 text-sm text-snow/80 md:grid-cols-3">
          <p><strong className="text-snow">Live on every screen.</strong> Reception, the staff board and the owner dashboard update each other the moment something changes.</p>
          <p><strong className="text-snow">No double booking.</strong> Two people booking the last room at the same moment can’t both get it; the second is told it has gone.</p>
          <p><strong className="text-snow">360° from a phone.</strong> The motion sensor knows where each photo was aimed, so the shots are placed on the sphere instead of guessed.</p>
        </div>
      </div>
    </section>
  )
}

type Cell = { v: string; good?: boolean }
const yes = (v = 'Yes'): Cell => ({ v, good: true })
const COLUMNS = ['What it is', 'Booking website and 360° tour you book from', 'Room QR service and live staff board', 'Reception, invoice and owner dashboard', 'Made for Pakistan: PKR, JazzCash, Easypaisa, WhatsApp', 'Price']
const ROWS: { name: string; ours?: boolean; cells: Cell[] }[] = [
  {
    name: 'Hotel Bundle',
    ours: true,
    cells: [
      { v: 'The whole stay in one system, for small hotels' },
      yes('Yes, both built in'),
      yes('Yes, built in'),
      yes('Yes, built in'),
      yes(),
      yes('Proposed: Rs 8,00,000 one-time, no monthly fee'),
    ],
  },
  {
    name: 'Cloudbeds, Mews',
    cells: [
      { v: 'Hotel management system with a booking engine' },
      { v: 'Booking engine yes; tours from partners' },
      { v: 'Through partner apps in their marketplace' },
      yes(),
      { v: 'Not shown' },
      { v: 'Not published (quote)' },
    ],
  },
  {
    name: 'Duve, Canary',
    cells: [
      { v: 'Guest app and online check-in for larger hotels' },
      { v: 'No; connects to your booking engine' },
      { v: 'Guest requests yes' },
      { v: 'Online check-in; needs a separate management system' },
      { v: 'Not shown' },
      { v: 'From about $300 (Canary) and $900 (Duve) a month' },
    ],
  },
  {
    name: 'Panoee, CloudPano',
    cells: [
      { v: '360° virtual tour makers' },
      { v: 'Tours with “book” hotspots; you link them to a booking engine yourself' },
      { v: 'No' },
      { v: 'No' },
      { v: 'Not shown' },
      { v: 'Separate subscription' },
    ],
  },
  {
    name: 'eZee Absolute, QloApps',
    cells: [
      { v: 'Back-office hotel software; QloApps is free and open source' },
      { v: 'Booking yes; no 360° tours' },
      { v: 'No room QR service' },
      yes(),
      { v: 'Not shown' },
      { v: 'QloApps free; eZee by quote' },
    ],
  },
]

function Compare() {
  return (
    <section id="compare" className="scroll-mt-20 bg-snow py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Eyebrow>How it compares</Eyebrow>
        <h2 className="mt-3 max-w-3xl text-4xl font-semibold">Others sell one piece. Hotel Bundle is all of them, already connected.</h2>
        <div className="mt-10 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[960px] border-collapse text-left text-sm">
            <thead>
              <tr className="bg-mist">
                <th className="p-4 font-semibold">Product</th>
                {COLUMNS.map((c) => (
                  <th key={c} className="p-4 align-bottom font-semibold">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.name} className={cx('border-t border-line align-top', r.ours && 'bg-lantern/10')}>
                  <th scope="row" className={cx('p-4 font-semibold', r.ours && 'text-pine')}>
                    {r.ours && <ShieldCheck size={16} className="mr-1.5 inline -translate-y-px text-lantern-2" />}
                    {r.name}
                  </th>
                  {r.cells.map((c, i) => (
                    <td key={i} className={cx('p-4', c.good ? 'font-semibold text-ok' : 'text-muted', r.ours && i === 0 && 'font-semibold text-slate')}>
                      {c.v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 max-w-4xl text-xs text-muted">
          Checked 1 December 2026 from each product’s own pages and Hotel Tech Report. “Not shown” means we did not find it there; no competitor was
          tried hands-on. Canary and Duve starting prices are aggregator figures and may be out of date. Hotel Bundle’s price is an illustrative
          proposal.
        </p>
      </div>
    </section>
  )
}

function TryIt() {
  return (
    <section id="demo" className="scroll-mt-20 py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Eyebrow>Try it</Eyebrow>
        <h2 className="mt-3 max-w-3xl text-4xl font-semibold">See a hotel running on Hotel Bundle.</h2>
        <div className="mt-10 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <Link to="/aurora" className="group relative block overflow-hidden rounded-3xl bg-pine text-snow">
            <img src="/tours/thumbs/lobby.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-55 transition-transform duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-pine via-pine/50 to-transparent" />
            <div className="relative flex min-h-[340px] flex-col justify-end p-8">
              <span className="text-xs font-bold tracking-[0.16em] text-lantern uppercase">Hill hotel · Murree · 18 rooms</span>
              <h3 className="mt-2 text-4xl font-semibold">Aurora Heights Hotel</h3>
              <p className="mt-2 max-w-md text-snow/80">The guest website, 360° tours, booking and offers. Book a room, then follow it through reception and the staff board.</p>
              <span className="mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-lantern px-5 py-2.5 font-semibold text-slate">
                Open Aurora Heights <ArrowRight size={18} />
              </span>
            </div>
          </Link>
          <div className="grid gap-3">
            {[
              { to: '/desk', icon: ConciergeBell, t: 'Reception desk', d: 'Arrivals, 1-tap check-in, walk-ins, invoices' },
              { to: '/staff', icon: ClipboardList, t: 'Staff board', d: 'Room-service orders, live' },
              { to: '/owner', icon: BarChart3, t: 'Owner dashboard', d: 'Numbers, rooms, settings, add a room' },
            ].map((s) => (
              <Link key={s.to} to={s.to} className="flex items-center gap-4 rounded-2xl border border-line bg-snow p-5 hover:border-pine/40">
                <s.icon className="shrink-0 text-pine" />
                <span className="flex-1">
                  <span className="block font-semibold">{s.t}</span>
                  <span className="block text-sm text-muted">{s.d}</span>
                </span>
                <ArrowRight size={18} className="text-muted" />
              </Link>
            ))}
            <p className="px-1 text-sm text-muted">Staff screens ask for a demo PIN: <strong className="tabular text-slate">0000</strong>.</p>
          </div>
        </div>
      </div>
    </section>
  )
}

export function ProductPage() {
  useEffect(() => {
    const before = document.title
    document.title = 'Hotel Bundle: one system for the whole hotel stay'
    return () => {
      document.title = before
    }
  }, [])
  return (
    <div className="min-h-screen bg-mist">
      <header className="sticky top-0 z-30 border-b border-line bg-mist/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BundleLogo />
          <nav className="flex items-center gap-1 text-sm font-semibold">
            <a href="#features" className="hidden rounded-full px-3 py-2 hover:bg-slate/5 sm:block">Features</a>
            <a href="#how" className="hidden rounded-full px-3 py-2 hover:bg-slate/5 sm:block">How it works</a>
            <a href="#compare" className="hidden rounded-full px-3 py-2 hover:bg-slate/5 sm:block">Compare</a>
            <a href="#demo" className="ml-2 rounded-full bg-pine px-4 py-2 text-snow hover:bg-pine-2">Live demo</a>
          </nav>
        </div>
      </header>
      <main>
        <Hero />
        <Problem />
        <Features />
        <Flow />
        <Compare />
        <TryIt />
      </main>
      <footer className="border-t border-line py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <BundleLogo />
          <p>A student demo project. Aurora Heights is a fictional hotel and no payments are taken.</p>
        </div>
      </footer>
    </div>
  )
}
