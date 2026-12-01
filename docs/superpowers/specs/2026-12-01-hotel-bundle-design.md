# Hotel Bundle — design

Date: 2026-12-01 · Status: draft for approval

## 1. Intent and the why

A university project (built for the user's friend) that replaces SeatView, which the teacher rejected. It
combines two Instagram reels about hotels into **one website for one fictional hotel** that covers the
guest's whole journey: discover → book → pre-arrival check-in → arrive → stay → check-out → feedback,
plus the owner's view of the business.

- Reel 1 (Kajal Tech "Hotel OS"): booking QR + online ID check-in, 1-tap reception check-in, room QR for
  food/towels/water/staff/WiFi, live staff order screen, 1-click tax invoice to WhatsApp, owner
  dashboard, smart feedback.
- Reel 2 (Shah Fahid.Dev): 360° room tour, live availability, personalised package builder,
  direct-booking offers.

**Pitch (from the market research):** each of these exists commercially but sold separately (PMS,
booking engine, tour vendor, guest app, review tool) or as expensive suites (Duve/Canary,
$300–900+/mo) aimed at larger Western hotels; Pakistani systems only cover the back office. Hotel Bundle
shows them integrated for a small Pakistani hotel — a booking made on the website flows straight into
reception, the room QR, the staff board and the owner's numbers. Signature feature: **a 3D room tour you
can book from directly.**

## 2. Goals

1. Every feature from both reels works end to end in the demo (list in §6).
2. One continuous story can be demoed in ~10 minutes on one laptop.
3. Looks polished and modern; works on phone-sized screens for the guest pages.
4. Data survives page refresh; tabs update each other live.

## 3. Non-goals

- Multiple hotels / sign-up platform (user chose one hotel).
- Real payments, real WhatsApp API sending, real email/SMS.
- Real cross-device sync (a real phone and the laptop do not share data — see §5).
- OTA channel manager, real ID verification/OCR, real authentication.
- Deploying/pushing now (only when the user says).

## 4. Anti-goals (failure even if it "works")

- **Review gating.** Sending only happy guests to Google and hiding complaints breaks Google's policy
  (since 2018). Every guest gets the Google-review option; private feedback is open to everyone too.
- Passing as a real business: the hotel is fictional and the site carries a visible "Demo project"
  label; payments say "Demo — no money is charged".
- Losing data on refresh, or two tabs double-booking the last room.
- Touching SeatView (its code, repo or Vercel hosting) in any way.

## 5. Constraints

- **Location:** `D:\Stadium SP project\hotel-bundle\`, its own git repo; remote
  `github.com/habik0601-habibi/hotel-bundle`. Push only when the user says. SeatView's git will show
  `hotel-bundle/` as untracked; that is accepted and left alone.
- **No real database.** The "backend" runs in the browser:
  - `localStorage` for records, **IndexedDB** for uploaded ID images (too large for localStorage;
    downscaled to ~1000px JPEG before saving).
  - **Web Locks** to serialise bookings across tabs (no double booking of the last room).
  - **BroadcastChannel** so every open tab (guest, reception, staff, owner) updates live.
  - All behind small interfaces (as in SeatView's `infra.ts`) so a real database could replace it later.
- **Demo on one laptop.** Consequence of the in-browser backend: the guest's "phone" is a browser tab.
  Room QR codes are real and printable, but the demo opens them on the laptop (click the QR, or scan it
  with the laptop webcam scanner, or open the guest tab in a phone-frame view). Documented in the README
  so the teacher isn't surprised.
- Currency **PKR (Rs)**. Sales tax on hotel services shown as **"Sales tax (PRA) 16%"**, configurable in
  owner settings (demo rate, not tax advice).
- Unknown deadline; the plan is phased so a working demo exists after early phases.

## 6. Features (everything from both reels)

### Public website (guest, before booking)
- **Home:** hero with a live 3D room preview, hotel story, room types, facilities, offers, location,
  "Book direct" banner.
- **3D tours** (user's choice A — 3D-modelled, not photos): Standard, Deluxe, Family Suite, plus Lobby and
  Rooftop/Pool. Drag to look around, hotspots (e.g. "King bed", "Mountain view", "Smart TV"), and a
  **"Book this room" hotspot** that jumps to that room type's availability.
- **Live availability calendar:** per room type, booked-out days crossed out, "N rooms left", reacts live
  when another tab books.
- **Package builder ("Build your stay"):** toggle add-ons (breakfast, airport/Islamabad pickup, late
  checkout, bonfire night, spa/pool pass, extra bed) with running total; per-night vs per-stay pricing.
- **Direct-booking offers:** side-by-side "Third-party site — standard price" vs "Book direct — 10% off +
  free breakfast + free late checkout"; promo codes.
- **Checkout:** guest details, price breakdown incl. tax, demo payment (card / JazzCash / Easypaisa /
  pay at hotel), 10-minute room hold while paying.
- **Confirmation:** booking code + **booking QR**, link to pre-arrival check-in, "My booking" lookup by
  code + phone.

### Pre-arrival & arrival
- **Online check-in:** details, co-guests, arrival time, upload CNIC/passport (camera or file), consent
  checkbox. Booking marked "Ready for 1-tap check-in".
- **Reception desk:** today's arrivals/departures, scan booking QR (webcam) or search, **1-tap check-in**
  (auto-suggests a clean room of the booked type, owner can override) → prints/shows the **room QR**.
- Walk-in bookings created at the desk.

### In-stay (room QR → guest tab)
- "May I help you?" page for the room: free items (towel, water, toiletries), food menu with cart and
  prices, **Call staff**, **WiFi name + password**, house info.
- Order status live (New → On the way → Delivered).
- Running bill view; "Request check-out".
- **"Something not right?"** private issue report that alerts the owner live (fix it during the stay).

### Staff screen
- Live board: **New / On the way / Delivered** columns, sound + flash on new order, filter by kitchen /
  housekeeping / maintenance, assign to staff member. Delivered paid items post to the room's bill.

### Check-out
- **1-click invoice:** room nights, add-ons, room service, discount, tax, total; invoice number.
- Pay: cash / card / JazzCash / Easypaisa (demo). Printable/PDF via browser print.
- **"Send on WhatsApp":** opens WhatsApp (wa.me link) with the invoice summary pre-filled to the guest's
  number — real link, no API. Room status becomes "Needs cleaning" → housekeeping task created.

### Feedback (after check-out)
- Star rating + comment. **Every** guest sees "Share on Google" (placeholder link) and "Message the
  owner privately". Owner sees all feedback in an inbox. (Replaces the reel's review gating.)

### Owner dashboard
- Overview: total rooms, occupied now, arrivals/departures today, today's income, occupancy %, 30-day
  sales trend, direct vs third-party mix, add-on revenue.
- **Rooms grid:** vacant / occupied / needs cleaning / maintenance, click for details.
- **Bookings:** list, filter, detail, cancel/modify.
- **Housekeeping:** tasks from check-outs and requests, mark done.
- **Stock:** towels, water bottles, toiletries, key food items; decremented by orders; low-stock alerts.
- **Staff:** list, role, on-shift toggle, tasks done today.
- **Daily sales report.**
- **Feedback & issues inbox.**
- **Settings:** room prices, add-ons, offers/promo codes, tax rate, WiFi details, menu.
- **Demo controls:** reset to seed data; seeded with ~30 days of realistic history so charts look alive.

### Roles
No real login. A clear "Demo — switch role" menu (Guest / Reception / Staff / Owner) with a demo PIN for
staff/owner pages.

## 7. Approaches

- **Build: fresh React app on SeatView's stack, copying proven pieces (chosen, my call).** React 19 +
  TypeScript + Vite + Tailwind + three.js (react-three-fiber), zustand, react-router, qrcode/jsQR, vitest.
  Copy and adapt SeatView's infra seams, QR/scanner, demo checkout patterns, dashboard UI bits.
  - Rejected: duplicate the whole SeatView repo and strip it — drags stadium code along.
  - Rejected: plain HTML/JS — re-solves everything SeatView already solved.
- **Room tour: 3D-modelled rooms (user's choice A)** over real 360° photos (B): unique, consistent
  style, enables "book from inside the tour"; trades off photo-realism.
- **Hotel: one hotel (user's choice)** over a multi-hotel platform: depth and polish over breadth.

## 8. Decided by the user
- One hotel; 3D-modelled tours; in-browser backend; new folder `hotel-bundle` inside the SeatView
  folder; separate GitHub repo; push only on request; SeatView untouched.

## 9. My calls (correct any)
- Hotel: **"Aurora Heights Hotel, Murree"** (fictional), 18 rooms over 3 floors (8 Standard, 6 Deluxe,
  4 Family Suite).
- Tax 16% PRA (configurable); PKR prices roughly Rs 9,000 / 14,000 / 22,000 per night.
- Seeded history of ~30 days; promo code `DIRECT10`.
- ID images downscaled and kept in IndexedDB; "Delete my ID" after check-out.
- Availability is counted per room **type**; the specific room number is assigned at check-in.
- Room QR encodes a URL `/stay/<room token>`; the token changes at each check-in so old guests' QR
  stops working.
- English UI only.
- Unit tests (vitest) for availability, pricing/tax/invoice maths, booking concurrency, order state
  machine.
- Build order (each phase ends demoable):
  1. Foundation: app shell, design system, data layer, seed data, role switcher.
  2. Public site + availability + package builder + offers + checkout + confirmation.
  3. 3D tours (3 rooms + lobby + pool) with hotspots and "Book this room".
  4. Pre-arrival check-in + reception desk + room QR.
  5. In-stay guest page + staff board.
  6. Check-out invoice + WhatsApp + feedback.
  7. Owner dashboard (all tabs) + settings + demo controls.
  8. Polish, phone layouts, README with demo script, tests.

## 10. Left to the builder
- Exact visual design (palette, type), 3D room modelling details, hotspot placement, chart styling,
  component structure, menu items and seed names.
