# Hotel Bundle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single-hotel website ("Aurora Heights Hotel, Murree") that covers the whole guest journey — 3D tour, booking with packages and direct offers, pre-arrival check-in, reception, room-QR service, staff board, invoice + WhatsApp, feedback — plus an owner dashboard, all running on an in-browser backend.

**Architecture:** One React SPA. All hotel data is one JSON document (`HotelState`) in `localStorage`, changed only through `store.transact(fn)`, which takes a cross-tab Web Lock, re-reads the latest state, runs a pure domain function, saves, and broadcasts on a `BroadcastChannel` so every open tab re-renders. Domain logic lives in pure, unit-tested functions `(state, args, now) => result`; pages call them through `transact`. ID images go to IndexedDB.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind v4, react-router, zustand (UI-only state), three.js via @react-three/fiber + drei, qrcode, jsQR, lucide-react, motion, vitest. Same versions as SeatView's `package.json` (`D:\Stadium SP project\package.json`).

**Spec:** `docs/superpowers/specs/2026-12-01-hotel-bundle-design.md`

## Global Constraints

- Project root: `D:\Stadium SP project\hotel-bundle\` (its own git repo). Never modify anything outside it; SeatView is read-only reference.
- Never `git push`. The user will say when.
- Hotel: "Aurora Heights Hotel, Murree" (fictional). 18 rooms: 8 Standard (Rs 9,000/night), 6 Deluxe (Rs 14,000), 4 Family Suite (Rs 22,000), over 3 floors.
- Currency PKR, formatted `Rs 14,000`. Tax line label exactly `Sales tax (PRA) 16%`; rate configurable (default `0.16`).
- Direct-booking offer (website bookings, or desk bookings with promo `DIRECT10`): 10% off room nights + free breakfast + free late checkout. Comparison card copy: "Third-party site — standard price" vs "Book direct — 10% off + free breakfast + free late checkout".
- Room hold while paying: 10 minutes.
- Visible "Demo project" badge on every page; every payment UI says "Demo — no money is charged".
- No review gating: every feedback submitter sees both "Share on Google" and "Message the owner privately".
- Demo PINs: Reception/Staff `1234`, Owner `0000`. Role menu labelled "Demo — switch role".
- English UI only. Guest pages must work at 375px wide.
- Storage keys prefixed `hb:`; BroadcastChannel name `hotel-bundle`.

## Review Focus

1. Hold expires while the guest is on the payment step → confirm is refused with `expired`, the UI says "Your 10-minute hold ran out" and offers to re-check availability; the room is free again for others. (Task 4 test `confirm after expiry fails`.)
2. Old room QR after check-out (or after a new guest checks in) → `/stay/:token` shows "This room QR is no longer active"; orders are refused. (Task 10 test `orders refused for stale token`.)
3. Bad dates: check-out on/before check-in, check-in in the past, more than 30 nights → quote/hold return `invalid-dates`; calendar prevents selecting them. (Task 2 test `quote rejects invalid ranges`.)
4. Two tabs ordering the last bottle of water at once → exactly one succeeds, the other gets `out-of-stock`. (Task 10 test `last stock unit race`.)
5. Pakistani phone formats in the WhatsApp link (`0300 1234567`, `+92 300 1234567`, `923001234567`) → all become `923001234567`; junk numbers → button disabled. (Task 14 test `normalises PK phones`.)

---

## File Structure

```
hotel-bundle/
  package.json, vite.config.ts, tsconfig*.json, index.html, .gitignore, README.md, .claude/launch.json
  src/
    main.tsx, App.tsx (routes), index.css (theme)
    core/
      infra.ts          KV, LockFn, browserKV, memoryKV, memoryLock, browserLock, readJSON (copied from SeatView)
      store.ts          HotelStore: load/transact/subscribe/reset + BroadcastChannel
      blobs.ts          IndexedDB image store (put/get/delete) with in-memory fallback
      ids.ts            makeCode(prefix), makeToken(), seeded PRNG
      store.test.ts
    domain/
      types.ts          all data types (Task 2)
      dates.ts          DateKey helpers
      pricing.ts        quoteStay, formatPKR
      availability.ts   availabilityRange, availableCount
      bookings.ts       holdBooking, confirmBooking, cancelBooking, findBooking
      stay.ts           submitPrecheckin, checkIn, createWalkIn, placeOrder, advanceOrder, assignOrder, reportIssue, resolveIssue
      checkout.ts       buildInvoice, checkOut, payInvoice, completeHousekeeping, submitFeedback, whatsappLink, normalisePkPhone
      owner.ts          dashboard selectors + settings/stock/staff/room mutations
      *.test.ts         one per module
    data/seed.ts        buildSeed(now): HotelState
    state/
      hotel.ts          singleton store wired to browser; useHotel(selector); act(fn)
      session.ts        role + PIN (sessionStorage), booking draft (zustand)
    ui/                 Button, Card, Stat, Badge, Modal, Field, DemoBadge, RoleSwitcher, PinGate, PhoneFrame, QrCode, QrScanner, Calendar, Toggle, PriceBreakdown, EmptyState
    tour/
      TourCanvas.tsx    canvas, orbit-from-centre camera (drag to look), hotspot layer
      Hotspot.tsx
      roomKit.tsx       parametric room builder (walls, window w/ mountain view, bed, lamp, sofa, tv, rug)
      scenes.ts         SceneDef per scene: standard, deluxe, suite, lobby, pool (+ hotspots)
      LobbyScene.tsx, PoolScene.tsx
    pages/
      public/  HomePage, RoomTypePage, ToursPage, BookPage, BookingPage, MyBookingPage, PrecheckinPage, FeedbackPage
      stay/    StayPage
      desk/    DeskPage, CheckInPanel, CheckOutPanel, WalkInForm, RoomQrCard, InvoiceView
      staff/   StaffBoard
      owner/   OwnerLayout, Overview, RoomsTab, BookingsTab, HousekeepingTab, StockTab, StaffTab, SalesTab, InboxTab, SettingsTab
      Shell.tsx (public header/footer), StaffShell.tsx
```

---

### Task 1: Project scaffold, infra and the store

**Files:**
- Create: `package.json` (name `hotel-bundle`; scripts `dev`, `build: tsc -b && vite build`, `test: vitest run`, `lint: oxlint`; deps = SeatView's minus `postprocessing`, `@react-three/postprocessing`), `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `index.html` (title "Aurora Heights Hotel — Murree"), `.gitignore` (`node_modules`, `dist`), `.claude/launch.json` (name `hotel`, `npm run dev`, port 5174), `src/main.tsx`, `src/App.tsx` (placeholder route), `src/index.css`
- Create: `src/core/infra.ts` (copy of `D:\Stadium SP project\src\services\infra.ts`), `src/core/ids.ts`, `src/core/store.ts`
- Test: `src/core/store.test.ts`

**Interfaces:**
- Produces:
  - `ids.ts`: `makeCode(prefix: string, rand?: () => number): string` → e.g. `AH-7K2Q9M` (6 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`); `makeToken(rand?): string` (10 chars, same alphabet, lowercase); `mulberry32(seed: number): () => number`.
  - `store.ts`:
    ```ts
    export interface StoreDeps<S> { kv: KV; lock: LockFn; key: string; seed: () => S; version: number; channel?: { post(msg: unknown): void; listen(cb: () => void): () => void } }
    export class Store<S> {
      constructor(deps: StoreDeps<S>)
      get(): S                                  // cached; reads kv on first call / after external change
      transact<R>(fn: (draft: S) => R): Promise<R>  // lock → reread → structuredClone → fn → save → notify
      subscribe(cb: () => void): () => void
      reset(): Promise<void>                    // replaces with seed()
    }
    ```
    Persisted as `{ version, state }`; a missing key, unparsable JSON or wrong `version` → `seed()` is saved and used. If `fn` throws, nothing is saved and the error propagates.

- [ ] **Step 1:** Scaffold files above; `npm install`. Run `npm run build` → succeeds.
- [ ] **Step 2: Write failing tests** in `store.test.ts` (use `memoryKV()`, `memoryLock()`):
  - `seeds when empty`: `new Store({..., seed: () => ({ n: 0 }) }).get()` → `{ n: 0 }` and kv now holds it.
  - `reseeds on corrupt json`: kv key set to `"{oops"` → `get()` equals seed.
  - `reseeds on version change`: stored `{version: 1, state:{n:5}}`, store version 2 → `get().n === 0`.
  - `transact persists and notifies`: subscribe spy; `await transact(d => { d.n++ })` → `get().n === 1`, spy called once, a second Store on the same kv reads `n === 1`.
  - `throwing transact saves nothing`: `transact(() => { throw new Error('x') })` rejects; `get().n === 0`.
  - `serialises concurrent transactions`: two Stores sharing kv+lock each run 50 × `d.n++` concurrently → final `n === 100`.
- [ ] **Step 3:** Run `npx vitest run src/core/store.test.ts` → FAIL (module missing).
- [ ] **Step 4:** Implement `ids.ts` and `store.ts`. In `transact`, always re-read from kv inside the lock (other tabs may have written).
- [ ] **Step 5:** Run tests → PASS. `npm run build` → PASS.
- [ ] **Step 6:** Commit `chore: scaffold hotel-bundle with in-browser store`.

---

### Task 2: Domain types, dates and pricing

**Files:**
- Create: `src/domain/types.ts`, `src/domain/dates.ts`, `src/domain/pricing.ts`
- Test: `src/domain/pricing.test.ts`

**Interfaces:**
- Produces `types.ts` (later tasks use these names exactly):
  ```ts
  export type DateKey = string // 'YYYY-MM-DD' local
  export type RoomTypeId = 'standard' | 'deluxe' | 'suite'
  export interface RoomType { id: RoomTypeId; name: string; nightly: number; maxGuests: number; bed: string; sizeM2: number; view: string; features: string[]; sceneId: string; blurb: string }
  export type RoomStatus = 'vacant' | 'occupied' | 'cleaning' | 'maintenance'
  export interface Room { number: string; floor: number; typeId: RoomTypeId; status: RoomStatus; token: string | null; bookingId: string | null }
  export type AddOnUnit = 'per-night' | 'per-stay'
  export interface AddOn { id: string; name: string; price: number; unit: AddOnUnit; icon: string; freeWithDirect?: boolean }
  // seed add-ons: breakfast 1500/night (freeWithDirect), pickup 'Islamabad airport pickup' 6000/stay, latecheckout 2500/stay (freeWithDirect), bonfire 3000/stay, spa 'Spa & pool pass' 4000/stay, extrabed 2000/night
  export type BookingSource = 'website' | 'desk' | 'third-party'
  export type BookingStatus = 'held' | 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled'
  export interface GuestInfo { name: string; phone: string; email?: string; guests: number }
  export interface Precheckin { coGuests: string[]; idNumber: string; idKind: 'cnic' | 'passport'; idImageKey: string | null; arrivalTime: string; at: number }
  export interface Booking { id: string; code: string; typeId: RoomTypeId; checkIn: DateKey; checkOut: DateKey; guest: GuestInfo; addOnIds: string[]; source: BookingSource; direct: boolean; promo: string | null; status: BookingStatus; holdExpiresAt: number | null; createdAt: number; quote: Quote; payment: PaymentMethod | null; precheckin: Precheckin | null; roomNumber: string | null; checkedInAt: number | null; checkedOutAt: number | null; invoiceId: string | null }
  export type PaymentMethod = 'card' | 'jazzcash' | 'easypaisa' | 'cash' | 'pay-at-hotel'
  export interface QuoteLine { label: string; amount: number }
  export interface Quote { nights: number; roomTotal: number; addOnsTotal: number; discount: number; subtotal: number; tax: number; total: number; lines: QuoteLine[] }
  export type Department = 'kitchen' | 'housekeeping' | 'maintenance' | 'frontdesk'
  export interface MenuItem { id: string; name: string; price: number; department: Department; category: 'free' | 'food' | 'drinks'; stockId?: string }
  export type OrderStatus = 'new' | 'on_the_way' | 'delivered'
  export interface OrderLine { itemId: string; name: string; qty: number; price: number }
  export interface Order { id: string; roomNumber: string; bookingId: string; department: Department; lines: OrderLine[]; note: string; status: OrderStatus; staffId: string | null; createdAt: number; updatedAt: number }
  export interface StockItem { id: string; name: string; qty: number; lowAt: number; unit: string }
  export interface StaffMember { id: string; name: string; role: 'reception' | 'kitchen' | 'housekeeping' | 'maintenance' | 'manager'; onShift: boolean }
  export interface HousekeepingTask { id: string; roomNumber: string; reason: 'checkout' | 'request'; createdAt: number; doneAt: number | null }
  export interface Invoice { id: string; number: string; bookingId: string; lines: QuoteLine[]; subtotal: number; tax: number; total: number; issuedAt: number; paidWith: PaymentMethod | null; paidAt: number | null }
  export interface Feedback { id: string; bookingId: string; guestName: string; rating: 1|2|3|4|5; comment: string; at: number }
  export interface Issue { id: string; roomNumber: string; bookingId: string; text: string; at: number; resolvedAt: number | null }
  export interface Settings { hotelName: string; taxRate: number; directDiscount: number; wifiName: string; wifiPassword: string; googleReviewUrl: string; promoCodes: string[]; invoiceSeq: number; ownerPhone: string }
  export interface HotelState { settings: Settings; roomTypes: RoomType[]; rooms: Room[]; addOns: AddOn[]; menu: MenuItem[]; stock: StockItem[]; staff: StaffMember[]; bookings: Booking[]; orders: Order[]; housekeeping: HousekeepingTask[]; invoices: Invoice[]; feedback: Feedback[]; issues: Issue[] }
  export type Fail<R extends string> = { ok: false; reason: R }
  ```
- Produces `dates.ts`: `toKey(d: Date): DateKey`, `fromKey(k: DateKey): Date`, `addDays(k: DateKey, n: number): DateKey`, `nightsBetween(a: DateKey, b: DateKey): number`, `eachNight(a: DateKey, b: DateKey): DateKey[]` (a inclusive, b exclusive).
- Produces `pricing.ts`:
  ```ts
  export interface QuoteInput { typeId: RoomTypeId; checkIn: DateKey; checkOut: DateKey; addOnIds: string[]; direct: boolean }
  export function quoteStay(s: HotelState, q: QuoteInput, today: DateKey): { ok: true; quote: Quote } | Fail<'invalid-dates' | 'unknown-type'>
  export function formatPKR(n: number): string   // 'Rs 14,000'
  ```
  Rules: nights = nightsBetween; invalid if nights < 1, nights > 30, or checkIn < today. roomTotal = nightly × nights. Add-on cost = price × (nights if per-night else 1), but 0 when `direct && freeWithDirect`. discount = round(roomTotal × directDiscount) if direct else 0. subtotal = roomTotal + addOnsTotal − discount. tax = round(subtotal × taxRate). total = subtotal + tax. `lines` lists room ("Deluxe × 2 nights"), each add-on (free ones as "Breakfast (free — book direct)" with 0), discount (negative), tax with label `Sales tax (PRA) 16%` (percentage from taxRate).

- [ ] **Step 1: Write failing tests** `pricing.test.ts` with a minimal state fixture (deluxe 14000, breakfast 1500 per-night freeWithDirect, pickup 6000 per-stay, taxRate 0.16, directDiscount 0.10):
  - `prices a third-party style stay`: deluxe 2 nights, [breakfast, pickup], direct false → roomTotal 28000, addOnsTotal 9000, discount 0, subtotal 37000, tax 5920, total 42920.
  - `applies direct offer`: same, direct true → addOnsTotal 6000, discount 2800, subtotal 31200, tax 4992, total 36192; a line `{label: 'Breakfast (free — book direct)', amount: 0}` exists.
  - `quote rejects invalid ranges`: checkOut == checkIn, checkOut < checkIn, 31 nights, checkIn yesterday → each `{ ok:false, reason:'invalid-dates' }`.
  - `formatPKR`: `formatPKR(42920) === 'Rs 42,920'`.
  - `dates`: `nightsBetween('2026-12-30','2027-01-02') === 3`; `eachNight` of that range has 3 keys ending `'2027-01-01'`.
- [ ] **Step 2:** Run `npx vitest run src/domain` → FAIL.
- [ ] **Step 3:** Implement `types.ts`, `dates.ts`, `pricing.ts`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: domain types and stay pricing`.

---

### Task 3: Seed data and availability

**Files:**
- Create: `src/data/seed.ts`, `src/domain/availability.ts`
- Test: `src/data/seed.test.ts`, `src/domain/availability.test.ts`

**Interfaces:**
- Consumes: Task 2 types, `quoteStay`, `mulberry32`, `makeCode`, `makeToken`.
- Produces:
  - `buildSeed(now: number): HotelState` — deterministic for a given `now` (PRNG seed 42). Contents: settings (hotelName "Aurora Heights Hotel", taxRate 0.16, directDiscount 0.10, wifiName "AuroraHeights_Guest", wifiPassword "murree2026", googleReviewUrl "https://www.google.com/search?q=Aurora+Heights+Hotel+Murree" , promoCodes ['DIRECT10'], ownerPhone '923001112233'); 3 room types (copy per Global Constraints; sceneIds 'standard' | 'deluxe' | 'suite'); 18 rooms (floor 1: 101–106 standard; floor 2: 201–202 standard, 203–208 deluxe; floor 3: 301–304 suite); the 6 add-ons from Task 2 comment; ~14 menu items (free: towel, water bottle, toiletries kit, extra blanket, iron — department housekeeping; food/drinks — kitchen: chicken karahi 1800, daal 700, paratha 150, chai 250, coffee 400, club sandwich 900, fries 450, soft drink 200); stock (towels 60, water 120, toiletries 40, blankets 25, low thresholds); 8 staff; ~30 days of checked-out history bookings (mix of website/third-party/desk) each with a paid invoice; today: 11 rooms occupied (checked_in, with tokens), 1 room maintenance (106), 2 cleaning; 3 arrivals today (confirmed, one with precheckin), 2 departures today; 4 open orders across statuses; ~12 feedback items (ratings 3–5); 1 open issue ("AC was slow in Room 204" style).
  - `availableCount(s: HotelState, typeId: RoomTypeId, night: DateKey, now: number): number` — rooms of type not in maintenance, minus bookings of that type whose night range covers `night` and whose status is confirmed/checked_in, or held with `holdExpiresAt > now`. Never below 0.
  - `availabilityRange(s, typeId, from: DateKey, days: number, now): { date: DateKey; left: number }[]`
  - `canBook(s, typeId, checkIn, checkOut, now): boolean` — every night has `left ≥ 1`.

- [ ] **Step 1: Write failing tests**
  - `seed.test.ts`: `buildSeed(T)` deep-equals another `buildSeed(T)`; 18 rooms, counts 8/6/4; every `checked_in` booking's room is `occupied` with a non-null token; every past booking has a paid invoice; invoice numbers unique.
  - `availability.test.ts` (fixture: 2 deluxe rooms, one in maintenance → capacity 1):
    - `counts capacity minus maintenance` → 1 on an empty night.
    - `confirmed booking blocks its nights only`: booking 10th→12th blocks 10th and 11th, not 12th.
    - `expired hold does not block`: held with `holdExpiresAt = now - 1` → left 1; with `now + 1000` → 0.
    - `cancelled does not block`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: seed hotel data and availability`.

---

### Task 4: Booking service

**Files:**
- Create: `src/domain/bookings.ts`
- Test: `src/domain/bookings.test.ts`

**Interfaces:**
- Consumes: `quoteStay`, `canBook`, `makeCode`.
- Produces (all mutate the passed draft; used inside `store.transact`):
  ```ts
  export const HOLD_MS = 10 * 60 * 1000
  export interface HoldInput extends QuoteInput { guest: GuestInfo; source: BookingSource; promo?: string }
  export function holdBooking(s: HotelState, i: HoldInput, now: number): { ok: true; booking: Booking } | Fail<'invalid-dates' | 'sold-out' | 'bad-promo' | 'too-many-guests'>
  export function confirmBooking(s: HotelState, bookingId: string, payment: PaymentMethod, now: number): { ok: true; booking: Booking } | Fail<'expired' | 'not-found' | 'not-held'>
  export function cancelBooking(s: HotelState, bookingId: string): { ok: true } | Fail<'not-found' | 'not-cancellable'>
  export function findBooking(s: HotelState, code: string, phone?: string): Booking | null  // code case-insensitive; phone compared via digits-only suffix match (last 10 digits)
  ```
  `direct` = `source === 'website' || promo ∈ settings.promoCodes`; unknown non-empty promo → `bad-promo`. Hold sets status `held`, `holdExpiresAt = now + HOLD_MS`. Confirm sets `confirmed`, clears `holdExpiresAt`. Desk bookings may be created then immediately confirmed. Cancel allowed for held/confirmed.

- [ ] **Step 1: Write failing tests** (fixture from `buildSeed` or a small one with 1 suite):
  - `hold then confirm`: hold → status held, code matches `/^AH-[A-Z2-9]{6}$/`; confirm with 'card' at now+60s → confirmed, payment 'card'.
  - `confirm after expiry fails`: confirm at `now + HOLD_MS + 1` → `{ok:false, reason:'expired'}` and the room is bookable again by another hold.
  - `sold out`: with 1 suite, second overlapping hold → `sold-out`.
  - `last room race`: Store with memoryKV/memoryLock, two concurrent `transact(d => holdBooking(d, …))` for the last suite → exactly one `ok`.
  - `promo`: source 'desk' + promo 'DIRECT10' → `direct === true`; promo 'NOPE' → `bad-promo`.
  - `too many guests`: standard (maxGuests 2) with 3 guests → `too-many-guests`.
  - `findBooking`: finds by lowercased code; with phone '0300-1234567' matches guest phone '+92 300 1234567'; wrong phone → null.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: booking holds, confirmation and lookup`.

---

### Task 5: App shell, design system, live data hook, roles

**Files:**
- Create: `src/state/hotel.ts`, `src/state/session.ts`, `src/ui/*` (components listed in File Structure except Calendar, QrScanner, PriceBreakdown which come with their tasks), `src/pages/Shell.tsx`, `src/pages/StaffShell.tsx`
- Modify: `src/App.tsx`, `src/index.css`

**Interfaces:**
- Consumes: `Store`, `browserKV`, `browserLock`, `buildSeed`.
- Produces:
  - `hotel.ts`: `export const hotel: Store<HotelState>` (key `hb:state`, version 1, channel = BroadcastChannel `hotel-bundle`); `useHotel<T>(sel: (s: HotelState) => T): T` (via `useSyncExternalStore`; memoise selector results that build arrays); `act<R>(fn: (d: HotelState) => R): Promise<R>` = `hotel.transact`; `useNow(intervalMs = 1000): number`.
  - `session.ts`: `type Role = 'guest' | 'reception' | 'staff' | 'owner'`; `useRole(): [Role, (r: Role) => void]`; `unlockRole(r: Role, pin: string): boolean` (reception/staff `1234`, owner `0000`; stored in sessionStorage key `hb:role`); `useBookingDraft` zustand store `{ typeId, checkIn, checkOut, guests, addOnIds, set(patch), reset() }`.
  - `ui/PinGate.tsx`: `<PinGate role="owner">{children}</PinGate>` shows PIN form until unlocked.
  - `ui/PhoneFrame.tsx`: `<PhoneFrame>{children}</PhoneFrame>` — 390×800 device frame on desktop, plain on narrow screens.
  - `ui/QrCode.tsx`: `<QrCode value={string} size={number} />` (qrcode lib → canvas/dataURL).
- Routes in `App.tsx`: `/`, `/rooms/:typeId`, `/tours/:sceneId?`, `/book`, `/booking/:code`, `/my-booking`, `/checkin/:code`, `/feedback/:code`, `/stay/:token`, `/desk`, `/staff`, `/owner/*` (desk/staff/owner wrapped in `PinGate`, inside `StaffShell`).

- [ ] **Step 1:** Load the `frontend-design:frontend-design` skill and pick the visual direction: warm, premium mountain-hotel look for public pages (light theme), denser dark-on-light operations look for desk/staff/owner. Define theme tokens in `index.css` (`@theme`).
- [ ] **Step 2:** Implement `hotel.ts`, `session.ts`, the ui components, both shells (public header: logo, Rooms, Tours, Offers, My booking, "Book now"; footer with "Demo project — fictional hotel"), `DemoBadge` fixed on every page, `RoleSwitcher` in the footer/staff shell.
- [ ] **Step 3:** Placeholder page per route. Run `npm run build` → PASS.
- [ ] **Step 4:** `preview_start {name:'hotel'}`; verify: every route renders, Owner route asks for PIN and `0000` unlocks it, opening a second tab and running `act(d => { d.settings.wifiName = 'X' })` from the console of tab 1 updates a WiFi readout in tab 2 within 1 s. No console errors.
- [ ] **Step 5:** Commit `feat: app shell, live store hook and demo roles`.

---

### Task 6: Public site — home, room pages, availability calendar, package builder, offers

**Files:**
- Create: `src/pages/public/HomePage.tsx`, `src/pages/public/RoomTypePage.tsx`, `src/ui/Calendar.tsx`, `src/ui/PriceBreakdown.tsx`, `src/pages/public/OfferCompare.tsx`, `src/pages/public/PackageBuilder.tsx`

**Interfaces:**
- Consumes: `useHotel`, `availabilityRange`, `quoteStay`, `useBookingDraft`, `formatPKR`.
- Produces:
  - `<Calendar typeId from days={42} value={{checkIn, checkOut}} onChange />` — month grid; each day shows `left`; 0-left and past days are struck through and unselectable; selecting a range that crosses a sold-out night is refused with a hint; shows "N rooms left" for the selected range (min over nights).
  - `<PackageBuilder typeId nights direct value={addOnIds} onChange />` — toggles with price (`+Rs 1,500 / night`, or "Free — book direct"), running "Your extras" total.
  - `<OfferCompare quoteDirect quoteThirdParty />` — the two-card comparison (copy from Global Constraints) with the saving amount.
  - `<PriceBreakdown quote />`.
- Home: hero (Task 9 inserts the 3D preview; leave a slot), three room-type cards (price from, size, guests, "Take the 3D tour", "Check dates"), facilities strip (lobby, rooftop pool, restaurant, bonfire), Book-direct banner, location block (Mall Road, Murree; text only), FAQ.
- Room type page: tour slot (Task 8), features, Calendar, guests stepper (≤ maxGuests), PackageBuilder, OfferCompare, sticky summary with "Continue to book" → `/book` (draft saved in `useBookingDraft`).

- [ ] **Step 1:** Implement the components and pages.
- [ ] **Step 2:** Verify in preview: pick deluxe 2 nights + breakfast + pickup → summary total `Rs 36,192` (website = direct, per Task 2 test values with seed prices); OfferCompare shows the third-party total `Rs 42,920`; clicking a struck-through date does nothing; at 375px width nothing overflows.
- [ ] **Step 3:** Commit `feat: public site with live availability, package builder and direct offer`.

---

### Task 7: Booking checkout, confirmation, booking QR, My booking

**Files:**
- Create: `src/pages/public/BookPage.tsx`, `src/pages/public/BookingPage.tsx`, `src/pages/public/MyBookingPage.tsx`

**Interfaces:**
- Consumes: `holdBooking`, `confirmBooking`, `cancelBooking`, `findBooking`, `act`, `useNow`, `QrCode`.
- Produces: booking QR value format `AHB:<code>` (parsed by the desk scanner in Task 12).
- BookPage flow: guest details form (name, phone required, PK phone pattern; email optional) → "Hold my room" calls `holdBooking` (source 'website') → payment step with 10:00 countdown, methods card / JazzCash / Easypaisa / Pay at hotel, all fake fields with "Demo — no money is charged" → `confirmBooking` → navigate `/booking/<code>`. On `expired`: message "Your 10-minute hold ran out" + "Check availability again". On `sold-out`: "Someone just booked the last room" + back to calendar. Leaving the page while held cancels the hold.
- BookingPage: confetti, booking code, QR (`AHB:<code>`), stay summary, PriceBreakdown, "Complete online check-in" → `/checkin/<code>`, "Add to calendar" not needed. Status-aware (confirmed / checked in / checked out / cancelled).
- MyBookingPage: code + phone form → `findBooking` → link to BookingPage; cancel button for confirmed bookings.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** Verify in preview: full booking succeeds and appears in a second tab's calendar as one fewer room left; two tabs racing for the last suite → one gets the sold-out message; set system to a hold with `holdExpiresAt` in the past via console → confirm shows the expiry message; My booking finds the booking with `0300…` style phone.
- [ ] **Step 3:** Commit `feat: booking checkout with timed hold, confirmation QR and lookup`.

---

### Task 8: 3D tour engine and the three room scenes

**Files:**
- Create: `src/tour/TourCanvas.tsx`, `src/tour/Hotspot.tsx`, `src/tour/roomKit.tsx`, `src/tour/scenes.ts`
- Modify: `src/pages/public/RoomTypePage.tsx` (fill tour slot)

**Interfaces:**
- Produces:
  ```ts
  export interface HotspotDef { id: string; label: string; detail: string; position: [number, number, number]; action?: { kind: 'book'; typeId: RoomTypeId } | { kind: 'goto'; sceneId: string } }
  export interface SceneDef { id: 'standard' | 'deluxe' | 'suite' | 'lobby' | 'pool'; title: string; render: () => JSX.Element; hotspots: HotspotDef[]; eye: [number, number, number] }
  export const scenes: Record<SceneDef['id'], SceneDef>
  <TourCanvas sceneId onBook={(typeId) => void} onGoto={(sceneId) => void} compact? />
  ```
- Camera: fixed at `eye` (standing height ~1.6 m), drag/touch rotates the view (yaw full 360°, pitch clamped ±35°), wheel/pinch zooms FOV 50–80; gentle idle auto-pan until first interaction; "Drag to explore" chip; 360° badge.
- `roomKit.tsx`: `<Room w d h floor wall>` plus props `<Bed size="king"|"twin">`, `<Window>` with a painted mountain/pine backdrop (gradient sky + layered peak silhouettes), `<Lamp>`, `<Sofa>`, `<Tv>`, `<Rug>`, `<Desk>`, `<Wardrobe>`; low-poly, warm lighting, soft shadows. Standard: 4×5 m, twin or queen; Deluxe: 5×6 m, king, balcony door, sofa; Suite: 7×7 m two zones, king + bunk/twin, sitting area, fireplace.
- Each room scene has 3–5 hotspots incl. one `{kind:'book'}` labelled "Book this room"; clicking it calls `onBook` → room page scrolls to the calendar.
- Performance: `dpr={[1, 2]}`, shadows on one directional light only; scene must stay ≥ 50 fps on the laptop (check with drei `<PerformanceMonitor>`; degrade dpr if low).

- [ ] **Step 1:** Implement engine + kit + three room scenes.
- [ ] **Step 2:** Verify in preview: each of `/rooms/standard|deluxe|suite` shows its room, drag rotates 360°, hotspots open a detail card, "Book this room" scrolls to the calendar; works with touch emulation at 375px; no console errors.
- [ ] **Step 3:** Screenshot each room; commit `feat: 3D room tours with bookable hotspots`.

---

### Task 9: Lobby and rooftop pool scenes, tours page, home hero

**Files:**
- Create: `src/tour/LobbyScene.tsx`, `src/tour/PoolScene.tsx`, `src/pages/public/ToursPage.tsx`
- Modify: `src/tour/scenes.ts`, `src/pages/public/HomePage.tsx`

**Interfaces:**
- Consumes: Task 8's `SceneDef`, `TourCanvas`.
- Lobby: reception desk, seating, chandelier, wood + stone; hotspots incl. `goto` pool and `goto` deluxe. Pool: rooftop heated pool with animated water shader-lite (scrolling normal/colour), loungers, railing, mountain panorama; hotspots incl. `goto` lobby.
- ToursPage `/tours/:sceneId?`: scene switcher chips "Rooms · Lobby · Pool", full-width TourCanvas, side panel listing hotspots.
- Home hero: `compact` TourCanvas of the deluxe room auto-panning behind the headline, with a static image fallback if WebGL is unavailable.

- [ ] **Step 1:** Implement. **Step 2:** Verify in preview: switching scenes works via chips and `goto` hotspots; home hero renders and stays smooth; WebGL-disabled fallback (`?nowebgl=1` debug flag forces it) shows the fallback.
- [ ] **Step 3:** Commit `feat: lobby and pool tours, tours page, 3D home hero`.

---

### Task 10: Stay service — pre-check-in, check-in, walk-ins, orders, stock, issues

**Files:**
- Create: `src/domain/stay.ts`, `src/core/blobs.ts`
- Test: `src/domain/stay.test.ts`

**Interfaces:**
- Consumes: Task 2 types, `holdBooking`/`confirmBooking`, `makeToken`.
- Produces:
  ```ts
  export function submitPrecheckin(s, bookingId: string, p: Omit<Precheckin, 'at'>, now): { ok: true } | Fail<'not-found' | 'wrong-status' | 'missing-id'>
  export function checkIn(s, bookingId: string, now, roomNumber?: string, rand?: () => number): { ok: true; room: Room } | Fail<'not-found' | 'wrong-status' | 'not-arrival-day' | 'no-clean-room' | 'room-unavailable'>
  export function suggestRoom(s, typeId: RoomTypeId): Room | null   // lowest-numbered vacant room of type
  export function createWalkIn(s, i: HoldInput, payment: PaymentMethod, now): { ok: true; booking: Booking } | Fail<'invalid-dates' | 'sold-out' | 'bad-promo' | 'too-many-guests'>  // source 'desk', hold+confirm in one step
  export function roomByToken(s, token: string): { room: Room; booking: Booking } | null  // null unless room occupied and booking checked_in
  export function placeOrder(s, token: string, lines: { itemId: string; qty: number }[], note: string, now): { ok: true; orders: Order[] } | Fail<'stale-token' | 'empty' | 'out-of-stock' | 'unknown-item'>
  export function advanceOrder(s, orderId: string, now): { ok: true; order: Order } | Fail<'not-found' | 'already-delivered'>
  export function assignOrder(s, orderId: string, staffId: string): { ok: true } | Fail<'not-found'>
  export function reportIssue(s, token: string, text: string, now): { ok: true; issue: Issue } | Fail<'stale-token' | 'empty'>
  export function resolveIssue(s, issueId: string, now): { ok: true } | Fail<'not-found'>
  ```
  Rules: check-in allowed for `confirmed` bookings on `checkIn` date (or later, before checkOut); sets room occupied, new token, `bookingId`, booking `checked_in` + `roomNumber` + `checkedInAt`. `placeOrder` groups lines by item department into one order per department (call-staff item → frontdesk); decrements stock for items with `stockId` and refuses the whole order if any would go below 0. A "Call staff" order is a menu item `callstaff` (price 0, frontdesk).
- `blobs.ts`: `putImage(key: string, blob: Blob): Promise<void>`, `getImage(key): Promise<Blob | null>`, `deleteImage(key): Promise<void>`, `downscaleImage(file: File, maxSide = 1000): Promise<Blob>` (canvas → JPEG 0.8). Falls back to an in-memory Map when IndexedDB is unavailable (then `idImageKey` still set; image lost on reload — UI says so).

- [ ] **Step 1: Write failing tests** `stay.test.ts`:
  - `precheckin requires id`: empty `idNumber` → `missing-id`; valid → booking.precheckin set.
  - `one-tap check-in assigns clean room`: arrival booking deluxe → room = suggestRoom (vacant, lowest number), status occupied, token length 10, booking checked_in.
  - `check-in refuses before arrival day` → `not-arrival-day`.
  - `no clean room`: all deluxe rooms occupied/cleaning → `no-clean-room`.
  - `orders split by department and decrement stock`: towel + chai → 2 orders (housekeeping, kitchen); towels stock −1.
  - `last stock unit race`: water qty 1, two concurrent `transact` placeOrder for water → one ok, one `out-of-stock`; qty 0.
  - `orders refused for stale token`: token from a room after a new check-in rotates it → `stale-token`.
  - `advance order`: new → on_the_way → delivered → then `already-delivered`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: check-in, room tokens, orders and stock`.

---

### Task 11: Pre-arrival online check-in page

**Files:**
- Create: `src/pages/public/PrecheckinPage.tsx`

**Interfaces:**
- Consumes: `findBooking` (by code), `submitPrecheckin`, `downscaleImage`, `putImage`, `act`.
- Page `/checkin/:code`: shows booking summary; form: ID kind (CNIC / Passport), ID number (CNIC pattern `#####-#######-#`), ID photo (file input with `capture="environment"`, preview, retake), co-guest names (count = guests − 1), arrival time select, consent checkbox "I agree the hotel keeps my ID for this stay" (required). On submit → image saved under key `id:<bookingId>`, then `submitPrecheckin`. Success screen: "You're ready for 1-tap check-in" with the booking QR again. Already-done → shows the done state with "Edit details".

- [ ] **Step 1:** Implement. **Step 2:** Verify in preview: upload a 4000px test image → stored blob ≤ 1000px side; refresh keeps the done state; invalid CNIC blocks submit.
- [ ] **Step 3:** Commit `feat: pre-arrival online check-in with ID upload`.

---

### Task 12: Reception desk — arrivals, scan, 1-tap check-in, room QR, walk-ins

**Files:**
- Create: `src/pages/desk/DeskPage.tsx`, `src/pages/desk/CheckInPanel.tsx`, `src/pages/desk/RoomQrCard.tsx`, `src/pages/desk/WalkInForm.tsx`, `src/ui/QrScanner.tsx` (adapted from `D:\Stadium SP project\src\pages\ScannerPage.tsx` jsQR camera loop)

**Interfaces:**
- Consumes: `checkIn`, `suggestRoom`, `createWalkIn`, `findBooking`, `getImage`, `QrCode`, `availabilityRange`.
- Produces: `<QrScanner onResult={(text: string) => void} />`; `parseScan(text): { kind: 'booking'; code: string } | { kind: 'stay'; token: string } | null` (accepts `AHB:<code>`, a bare code, or a URL ending `/stay/<token>`), exported from `QrScanner.tsx` and unit-tested in `src/ui/QrScanner.test.ts` (3 formats + junk → null).
- Room QR value: `${location.origin}/stay/<token>`.
- Desk layout: tabs Arrivals (today; badge "Pre-checked-in ✓" or "Needs ID"), In-house, Departures, Walk-in, plus "Scan QR" button and search by code/name. CheckInPanel: guest + ID image + suggested room (dropdown of vacant rooms of type) + big **Check in** button (one tap when pre-checked-in; otherwise inline ID fields first). After check-in: RoomQrCard with QR, room number, WiFi, "Print" (print CSS: card only) and "Open guest view" (opens `/stay/<token>` in a new tab inside PhoneFrame).

- [ ] **Step 1:** Write `QrScanner.test.ts` for `parseScan` → FAIL → implement → PASS.
- [ ] **Step 2:** Implement desk UI.
- [ ] **Step 3:** Verify in preview: seeded pre-checked-in arrival checks in with one click; the room grid in another tab (owner, later) / in-house list updates live; scanning a booking QR shown on screen via webcam (or pasting `AHB:<code>` in the manual box) opens that booking; walk-in for tonight creates and checks in.
- [ ] **Step 4:** Commit `feat: reception desk with 1-tap check-in and room QR`.

---

### Task 13: Guest stay page and live staff board

**Files:**
- Create: `src/pages/stay/StayPage.tsx`, `src/pages/staff/StaffBoard.tsx`

**Interfaces:**
- Consumes: `roomByToken`, `placeOrder`, `advanceOrder`, `assignOrder`, `reportIssue`, `useHotel`, `PhoneFrame`.
- StayPage `/stay/:token` (inside PhoneFrame on wide screens): header "May I help you?" + "Room 204 · Hi Rahul"; tiles: Free items, Order food, Call staff, Free WiFi (shows name + password with copy); cart sheet; "My requests" with live status chips; "Running bill" (delivered paid items + room total so far); "Something not right?" issue form ("Sent privately to the manager"); "Request check-out" (creates a frontdesk order "Check-out requested"). Invalid token → "This room QR is no longer active. Please ask reception."
- StaffBoard `/staff`: three columns New / On the way / Delivered (delivered shows last 2 hours), cards show room, items, age ("2 min ago"), department colour, assignee select (on-shift staff of matching role); click advances; department filter chips; new-order alert: sound (WebAudio beep, toggle "Sound on") + card flash + count in tab title. Open issues banner for owner/reception.

- [ ] **Step 1:** Implement both pages.
- [ ] **Step 2:** Verify in preview with two tabs: ordering in the stay tab shows on the staff board within 1 s with flash; advancing shows status change in the stay tab; out-of-stock item is shown disabled; stale token page shows the inactive message.
- [ ] **Step 3:** Commit `feat: room QR guest page and live staff order board`.

---

### Task 14: Check-out service — invoice, payment, WhatsApp, housekeeping, feedback

**Files:**
- Create: `src/domain/checkout.ts`
- Test: `src/domain/checkout.test.ts`

**Interfaces:**
- Consumes: Task 2 types, `Quote`.
- Produces:
  ```ts
  export function buildInvoiceLines(s, bookingId: string): { lines: QuoteLine[]; subtotal: number; tax: number; total: number } | null
  export function checkOut(s, bookingId: string, now): { ok: true; invoice: Invoice } | Fail<'not-found' | 'wrong-status' | 'open-orders'>
  export function payInvoice(s, invoiceId: string, method: PaymentMethod, now): { ok: true } | Fail<'not-found' | 'already-paid'>
  export function completeHousekeeping(s, taskId: string, now): { ok: true } | Fail<'not-found'>
  export function submitFeedback(s, bookingCode: string, rating: 1|2|3|4|5, comment: string, now): { ok: true } | Fail<'not-found' | 'not-checked-out' | 'already-given'>
  export function normalisePkPhone(raw: string): string | null   // → '92' + 10 digits, or null
  export function whatsappLink(phone: string, inv: Invoice, s: HotelState, origin: string): string | null  // https://wa.me/<92…>?text=<encoded>
  ```
  Invoice lines = booking quote's room/add-on/discount lines + one line per delivered paid order line ("Room service — Chicken karahi × 1"); tax recomputed on the new subtotal with `Sales tax (PRA) 16%` label. Number `INV-` + 4-digit `settings.invoiceSeq` (then increment). `checkOut` refuses while the room has orders not delivered (`open-orders`), sets booking `checked_out`, room `cleaning`, token null, bookingId null, creates a HousekeepingTask, and deletes nothing else (ID image deletion is UI: Task 15). `completeHousekeeping` sets room `vacant`. WhatsApp text: hotel name, invoice number, guest, stay dates, total in `Rs` format, "Thank you for staying with us!" and the feedback link `${origin}/feedback/<code>`.

- [ ] **Step 1: Write failing tests**:
  - `invoice adds delivered room service`: booking quote subtotal 31200 + delivered karahi 1800 → subtotal 33000, tax 5280, total 38280; undelivered order not included.
  - `checkout blocked by open orders` → `open-orders`; after delivering → ok, room `cleaning`, token null, housekeeping task exists, invoice number `INV-0001` style and seq incremented.
  - `housekeeping makes room vacant`.
  - `pay once`: second pay → `already-paid`.
  - `feedback once, only after checkout`.
  - `normalises PK phones`: `'0300 1234567'`, `'+92 300 1234567'`, `'923001234567'`, `'03001234567'` → `'923001234567'`; `'12345'`, `'abc'` → null.
  - `whatsapp link`: starts with `https://wa.me/923001234567?text=` and decoded text contains `INV-` and `Rs 38,280`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: check-out invoices, WhatsApp link, housekeeping and feedback rules`.

---

### Task 15: Check-out UI, printable invoice, feedback page

**Files:**
- Create: `src/pages/desk/CheckOutPanel.tsx`, `src/pages/desk/InvoiceView.tsx`, `src/pages/public/FeedbackPage.tsx`
- Modify: `src/pages/desk/DeskPage.tsx` (Departures/In-house → CheckOutPanel)

**Interfaces:**
- Consumes: `buildInvoiceLines`, `checkOut`, `payInvoice`, `whatsappLink`, `normalisePkPhone`, `submitFeedback`, `deleteImage`.
- CheckOutPanel: invoice preview → **Check out & create invoice** (one click) → InvoiceView (hotel header, "Tax invoice", number, guest, room, lines, tax, total) with pay buttons Cash / Card / JazzCash / Easypaisa (demo), **Send on WhatsApp** (opens link in new tab; disabled with hint if phone invalid), **Print / PDF** (`window.print`, print CSS shows invoice only), and "Delete guest ID image" (default checked on check-out).
- FeedbackPage `/feedback/:code`: star rating + comment → submit → thank-you screen that shows, **for every rating**, "Share on Google" (opens `settings.googleReviewUrl`) and "Message the owner privately" (opens `https://wa.me/<ownerPhone>`). Already given → thank-you screen.

- [ ] **Step 1:** Implement. **Step 2:** Verify in preview: check out a seeded in-house guest with a delivered order → invoice total matches `buildInvoiceLines`; the WhatsApp link opens `wa.me` with the text; print preview shows only the invoice; room shows "cleaning"; a 2-star feedback still shows the Google button.
- [ ] **Step 3:** Commit `feat: one-click check-out, invoice, WhatsApp and feedback page`.

---

### Task 16: Owner dashboard — overview, rooms, bookings, housekeeping

**Files:**
- Create: `src/domain/owner.ts`, `src/pages/owner/OwnerLayout.tsx`, `Overview.tsx`, `RoomsTab.tsx`, `BookingsTab.tsx`, `HousekeepingTab.tsx`
- Test: `src/domain/owner.test.ts`

**Interfaces:**
- Produces in `owner.ts`:
  ```ts
  export interface Overview { totalRooms: number; occupied: number; arrivalsToday: number; departuresToday: number; incomeToday: number; occupancyPct: number; openOrders: number; openIssues: number }
  export function overview(s, today: DateKey): Overview          // incomeToday = sum of invoices paid today
  export function salesByDay(s, from: DateKey, days: number): { date: DateKey; total: number }[]
  export function sourceMix(s, from: DateKey, days: number): Record<BookingSource, number>   // count of bookings created in range, excl. cancelled
  export function addOnRevenue(s, from: DateKey, days: number): { addOnId: string; name: string; total: number }[]
  export function setRoomStatus(s, roomNumber: string, status: 'vacant' | 'maintenance'): { ok: true } | Fail<'not-found' | 'occupied'>
  ```
- OwnerLayout: sidebar tabs Overview, Rooms, Bookings, Housekeeping, Stock, Staff, Sales, Inbox, Settings (Task 17 fills the last five).
- Overview: stat tiles (Total rooms, Occupied now, Arrivals today, Today's income, Occupancy %), 30-day sales bar chart (hand-built SVG), direct vs third-party donut/bar, add-on revenue list, live feed of latest orders/issues. Load the `dataviz` skill before building charts.
- RoomsTab: 3-floor grid coloured by status, click → detail (guest, dates, token QR re-print, set maintenance/vacant).
- BookingsTab: table with filters (status, source, date), search, detail drawer with cancel. ("Modify" from the spec = cancel + rebook; no separate edit flow.)
- HousekeepingTab: open tasks list → "Mark clean" (`completeHousekeeping`).

- [ ] **Step 1: Write failing tests** `owner.test.ts` on `buildSeed(T)`: `overview` occupied 11, totalRooms 18, occupancyPct = round(11/18*100) = 61; `salesByDay` length 30 and sum equals sum of seeded paid invoices in range; `setRoomStatus` on an occupied room → `occupied`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement selectors, then UI. **Step 4:** Run → PASS.
- [ ] **Step 5:** Verify in preview: booking on the website in tab 1 increments the owner's bookings list live in tab 2; checking out a guest then marking clean flips the room tile cleaning → vacant.
- [ ] **Step 6:** Commit `feat: owner dashboard overview, rooms, bookings, housekeeping`.

---

### Task 17: Owner dashboard — stock, staff, sales, inbox, settings, demo controls

**Files:**
- Create: `src/pages/owner/StockTab.tsx`, `StaffTab.tsx`, `SalesTab.tsx`, `InboxTab.tsx`, `SettingsTab.tsx`
- Modify: `src/domain/owner.ts`, `src/domain/owner.test.ts`

**Interfaces:**
- Produces in `owner.ts`: `adjustStock(s, stockId: string, delta: number): { ok: true } | Fail<'not-found' | 'negative'>`; `toggleShift(s, staffId: string): { ok: true } | Fail<'not-found'>`; `updateSettings(s, patch: Partial<Pick<Settings, 'taxRate' | 'directDiscount' | 'wifiName' | 'wifiPassword' | 'googleReviewUrl' | 'promoCodes'>>): { ok: true } | Fail<'invalid'>` (taxRate 0–0.5, directDiscount 0–0.5); `updatePrice(s, kind: 'room' | 'addon' | 'menu', id: string, price: number): { ok: true } | Fail<'not-found' | 'invalid'>` (price integer ≥ 0); `tasksDoneToday(s, staffId, today): number`.
- StockTab: list with qty, low-stock badge, +/− and "Restock +10". StaffTab: list, role, on-shift toggle, orders delivered today. SalesTab: daily sales report table for a chosen date (rooms, add-ons, room service, tax, total, payment-method split) + "Print". InboxTab: feedback (all ratings, newest first, average rating) and issues (open first, "Mark resolved"). SettingsTab: prices, add-ons, menu prices, tax rate, direct discount, WiFi, promo codes, Google review URL; **Demo controls**: "Reset demo data" (confirm dialog → `hotel.reset()`), "Simulate a busy hour" (creates 3–5 random orders from in-house rooms).

- [ ] **Step 1: Write failing tests** for `adjustStock` negative guard, `updateSettings` rejects taxRate 0.9, `updatePrice` rejects −1 and 1.5.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement selectors + UI. **Step 4:** Run → PASS.
- [ ] **Step 5:** Verify in preview: changing deluxe price in settings changes the public room page price live; reset restores seed; simulate busy hour fills the staff board.
- [ ] **Step 6:** Commit `feat: owner stock, staff, sales, inbox, settings and demo controls`.

---

### Task 18: Polish, phone layouts, README demo script, final verification

**Files:**
- Create: `README.md`
- Modify: any page needing layout fixes

- [ ] **Step 1:** Phone pass at 375×812 for every public and stay page; fix overflow/tap targets (≥ 40 px).
- [ ] **Step 2:** README: what it is, the market gap (from the spec's pitch), feature list mapped to the two reels, how to run (`npm install`, `npm run dev`), demo PINs, **one-laptop demo script** (10 steps: tour → book deluxe direct → pre-check-in → desk 1-tap check-in → open guest view → order chai + towel → staff board delivers → owner sees live → check out + WhatsApp → feedback), and the in-browser backend limitation (real phones don't sync) with how a real database would plug in (`Store` deps).
- [ ] **Step 3:** Run `npm run test` → all PASS; `npm run build` → PASS; `npm run lint` → no errors.
- [ ] **Step 4:** Walk the full demo script in the preview across 4 tabs (guest, desk, staff, owner); no console errors; screenshot key screens.
- [ ] **Step 5:** Commit `docs: README with demo script; polish`. Do **not** push.
