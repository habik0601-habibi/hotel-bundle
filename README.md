# Hotel Bundle: Aurora Heights Hotel, Murree

A university project: **one website that runs a small hotel from first look to final review.**
Guests take a 3D tour of their room and book it, check in online, order from a QR code in their
room and get their invoice on WhatsApp. Reception, staff and the owner run the hotel from the same
data, live.

> Demo project. Aurora Heights Hotel is fictional, and no payments are taken.

## Why this project

Everything here exists commercially, but sold **separately**: a booking engine, a 360° tour
vendor, a guest app for room service, a property management system, and a review tool (or an
expensive all-in-one suite such as Duve or Canary, aimed at large hotels). Hotel software made for
Pakistan mostly covers the back office only. Hotel Bundle shows them **working as one system for a
small Pakistani hotel**: a booking made on the website flows straight into reception, the room QR,
the staff board and the owner's numbers.

It combines the ideas of two Instagram reels:

| Feature | Where in the app |
|---|---|
| 360° virtual room tour (with "Book this room" inside the tour) | `/rooms/:type`, `/tours` |
| Live room availability, no call needed | room page calendar |
| Personalised package builder (breakfast, pickup, late checkout...) | room page, "Build your stay" |
| Direct-booking offer vs third-party sites | room page, home page |
| Booking QR + pre-arrival online check-in with ID upload | `/booking/:code`, `/checkin/:code` |
| One-tap check-in at reception | `/desk` |
| Room QR: free items, food, call staff, WiFi | `/stay/:token` |
| Live staff screen with instant order alerts | `/staff` |
| One-click tax invoice, sent on WhatsApp | `/desk`, Departures / In house |
| Owner dashboard: rooms, bookings, housekeeping, stock, staff, daily sales | `/owner` |
| Feedback after the stay | `/feedback/:code` |

**One deliberate change from the reels:** the reel's "smart feedback" sends only happy guests
to Google and hides complaints. That is *review gating*, and Google's policy has forbidden it since
2018. Here **every** guest is offered both a Google review and a private message to the owner.
Problems are caught *during* the stay instead, with the "Something not right?" button on the room
QR page.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests for the booking, pricing, check-in, order and invoice rules
npm run build
```

Demo PINs: **Reception / Staff `1234`**, **Owner `0000`**. Use "Demo — switch role" in the footer.

## Demo script (one laptop, about 10 minutes)

Open four browser tabs side by side: **Website**, **Reception** (`/desk`), **Staff board** (`/staff`) and **Owner** (`/owner`).

1. **Website:** open `/` (the Hotel Bundle product site with every feature and the comparison table), then *Open Aurora Heights* (`/aurora`). On the hotel home page the Deluxe Room turns in 3D behind the headline. Open *3D tours*, walk the Deluxe Room, lobby and heated pool.
2. Click **Book this room** inside the tour. Pick dates on the live calendar and add breakfast and the airport pickup. Note the direct price against the third-party price.
3. Enter a name and a mobile number, **hold the room** (10-minute timer), pay with the demo JazzCash option. The booking QR appears. *(Owner tab: the booking shows up at once.)*
4. Click **Check in online**: CNIC number, ID photo, consent.
5. **Reception:** the guest shows under Arrivals as *Pre-checked-in*. Scan or type the booking code, then **one tap** checks them in and prints the room QR card.
6. Click **Open guest view**. This tab is the guest's phone. Order chai and a towel.
7. **Staff board:** the order flashes in with a sound. Click *Start*, then *Delivered*. The guest's tab updates live.
8. On the guest page, use **Something not right?**. It appears on the staff board and in the owner's inbox.
9. **Reception, In house:** **Check out and create invoice**, take payment, **Send on WhatsApp** (opens WhatsApp with the invoice), **Print / PDF**.
10. Open the feedback link from the WhatsApp message. Give any rating: both Google and private options appear. **Owner:** the room shows *Needs cleaning*. Mark it clean, and check today's income, the sales report and the inbox.

*Settings → Demo controls* has **Simulate a busy hour** (fills the staff board) and **Reset demo data**.

## How it works (no server)

The whole "backend" runs in the browser, so the project needs no database or hosting account:

- All hotel data is one JSON document in `localStorage`, changed only through
  `store.transact()` (`src/core/store.ts`). That call takes a **Web Lock** shared by every tab,
  re-reads the latest data, applies the change and saves it, so two tabs can never both book the
  last room.
- A **BroadcastChannel** tells every open tab to refresh, which is why reception, staff and owner
  screens update live.
- ID photos are shrunk to 1000 px and kept in **IndexedDB**.
- The business rules are pure functions in `src/domain/`, covered by unit tests
  (`npm test`): pricing and tax, availability, timed holds, check-in, room tokens, orders and
  stock, invoices, WhatsApp numbers, feedback, owner reports.

**Limitation:** because the data lives in one browser, a real phone scanning a room QR does not
share data with the laptop. For the demo, the guest's "phone" is a browser tab on the same laptop
(shown in a phone frame). A real database can be added later by giving `Store` a different
`kv` and `lock` (for example Supabase), without changing the rules in `src/domain`.

## Project layout

```
src/
  core/      store (localStorage + Web Locks + BroadcastChannel), IndexedDB images, ids
  domain/    business rules + tests (pricing, availability, bookings, stay, checkout, owner)
  data/      demo seed data (18 rooms, 30 days of history)
  tour/      3D tours (react-three-fiber): real 360° photos of each space + clickable hotspots
  pages/     public site, reception desk, guest room page, staff board, owner dashboard
  ui/        shared components (calendar, QR, scanner, phone frame...)
docs/superpowers/   design and implementation plan
```

Built with React, TypeScript, Vite, Tailwind CSS, three.js, qrcode and jsQR.

## Photo credits

The 3D tours use real 360° photographs from [Poly Haven](https://polyhaven.com), released under
CC0 (public domain), so they are free to use. They stand in for the fictional hotel's own rooms.

| Space | Poly Haven photo | Photographer |
|---|---|---|
| Standard Room | Hotel Room | Greg Zaal |
| Deluxe Room | Relax Inn Seaview Suite | Dario Barresi, Jenelle van Heerden |
| Family Suite | Glasshouse Interior | Dario Barresi |
| Lobby lounge | Lythwood Lounge | Greg Zaal |
| Heated indoor pool | Indoor Pool | Oliksiy Yakovlyev |

To show a real room instead, replace `public/tours/<space>.jpg` with any 2:1 equirectangular
panorama (4096×2048 works well) and move the hotspots in `src/tour/scenes.tsx`.
