# Love n' Grill OS: Master Plan

> A complete restaurant management system for Love n' Grill (Pandak, Haripur).
> The goal is not "a website with a QR menu". It is one connected system where the customer's phone, the kitchen, the waiters and the owner all see the same live data.

---

## 0. Key decisions (made for you, change if you disagree)

| Decision | Choice | Why |
|---|---|---|
| Framework | **Next.js 16 (already installed) + TypeScript + Tailwind 4** | One codebase for customer site, kitchen, staff and admin |
| Backend | **Next.js Server Actions + Route Handlers** (no separate FastAPI at first) | One deploy, one language, less to maintain. Add a Python service later only for heavy AI/forecasting |
| Database + realtime + auth | **Supabase** (Postgres, Realtime, Auth, Storage) | Free tier, live order updates without building a WebSocket server |
| Hosting | Vercel or Cloudflare (free tier to start) | Upgrade to a paid plan before going live with real orders |
| Order types | **Dine-in + Takeaway + Delivery** | Dine-in uses QR; takeaway and delivery use the website |
| Ordering | **QR self-order + waiter-assisted** (waiter uses the same system on their phone) | Older customers or people without smartphones still get served |
| Wi-Fi | **Wi-Fi QR on table stand** + optional captive portal later | Works on any router; captive portal needs router support |
| Languages | **English + Urdu toggle** | Essential for Haripur customers |
| Payments | Cash, card at counter, JazzCash / Easypaisa (verified by staff or by webhook) | What customers in Pakistan actually use |

---

## 1. Brands & design system

DESIGN.md (auto-extracted from the old site) has been dropped. The site now runs **two brands under one roof**, with a switcher in the header:

| | **Love n' Grill** 🔥 (`/`) | **Love n' Brew** ☕ (`/brew`) |
|---|---|---|
| What | Pizza, burgers, broast, wings, pasta, rice, deals | Coffee, bubble tea, shakes, ice cream, waffles |
| Mood | Charcoal, flame, late-night energy | Latte foam, espresso, soft café |
| Colours | `#0b0908` bg, `#ff4d1a` flame, `#ffb21a` amber | `#f3eadc` bg, `#3a2115` espresso, `#c9773c` caramel + pastels (taro, matcha, mango, berry) |
| Type | Anton (huge condensed caps) + Bricolage Grotesque | Fraunces (soft, italic serif) + DM Sans |
| Shapes | Tight 14px radius, ticket-style deal cards, ember particles | Arch photo frames, pill buttons, round scoop cards |

- Both brands share **one cart, one checkout and one kitchen**. A customer can order a burger and a latte together.
- All components use semantic tokens (`bg`, `surface`, `fg`, `muted`, `accent`…) set per brand with `[data-brand]`, so every screen (kitchen, staff, admin) can be themed later without duplicating code.
- The switcher floods the screen with the other brand's colour and lands on the same page there (Menu → Menu).

## 2. The system: 5 apps, 1 codebase

```
lovengrill.pk
├── /                 Customer website (marketing + online ordering)
├── /t/[code]         QR dining app (opened by scanning the table)
├── /track/[id]       Live order tracking
├── /kitchen          Kitchen Display System (KDS), tablet
├── /staff            Waiter / cashier app, phone
└── /admin            Owner / manager dashboard
```

Everything reads from one database. An order placed at table 4 appears on the kitchen screen, waiter phone and admin dashboard within 1 second.

---

## 3. What makes it different from traditional systems

Traditional POS: waiter writes order → kitchen slip → customer waits blind → bill on paper.

| # | Unique feature | How it works |
|---|---|---|
| 1 | **Smart Table QR** | Each table has its own QR → opens `/t/A7K2` → system knows table, opens a dining session |
| 2 | **Wi-Fi QR** | Second QR on the same stand (`WIFI:T:WPA;S:LoveNGrill-Guest;P:xxxx;;`). Phone camera shows "Join network". Password also shown in the app with a copy button |
| 3 | **Anti-prank table lock** | A photographed QR can't be used from home: first order of a session needs a 4-digit **table code** printed on a small rotating card, OR staff approval. Geofence is a backup check |
| 4 | **Live kitchen tracker** | Customer sees real stages (Received → Cooking → Quality check → On its way) with real ETA, not a fake countdown |
| 5 | **Smart ETA engine** | ETA = longest station time (pizza/grill/fryer run in parallel) + current queue load. Learns from real timings over weeks |
| 6 | **Group ordering** | Friends scan the same table QR → join one shared cart → each sees who added what → one person confirms |
| 7 | **"Fire together" timing** | Kitchen gets told when to start fast items (fries 4 min) so the whole table's food arrives together with the slow items (pizza 15 min) |
| 8 | **One-tap service** | Call waiter / water / napkins / extra sauce / bill. Goes to the waiter assigned to that table, escalates to manager if ignored for 3 min |
| 9 | **Split bill by item** | Each person ticks what they ate; app calculates each share incl. tax |
| 10 | **AI food assistant (EN/Urdu)** | "Something spicy under Rs 1500 for 3 people" → suggests real menu items → builds the cart. Can never invent items or prices |
| 11 | **Kitchen busy-meter** | Homepage and takeaway page show "Kitchen is busy, ~25 min" so customers know before ordering |
| 12 | **Private feedback first** | After the meal: rate food/service. 1–3 stars → manager alerted instantly while the customer is still there. 4–5 stars → asked to leave a Google review |
| 13 | **WhatsApp receipts & updates** | Receipt and "your takeaway is ready" sent by WhatsApp (very common in Pakistan) |
| 14 | **Loyalty without an app** | Phone-number based points (OTP login). Birthday reward, visit streaks, "your usual" reorder |
| 15 | **Load-shedding mode** | If power or router goes down: ordering works on mobile data, kitchen tablet caches orders offline (PWA) and syncs when back |
| 16 | **Live table map** | Staff/admin see every table: empty, ordering, waiting for food (with timer), eating, bill requested, needs cleaning |
| 17 | **Menu 86 button** | Kitchen marks an item sold out → disappears from every customer's phone instantly |

---

## 4. Customer journeys

### A. Dine-in (QR)
1. Customer sits at Table 4. Stand has **2 QRs**: "Join Wi-Fi" and "Order here".
2. Scans Wi-Fi QR → phone joins guest network (one tap).
3. Scans Order QR → `/t/A7K2` → "Welcome to Table 4" (EN/Urdu).
4. Browses menu, customizes (size, extra cheese, spice level), or asks the AI assistant.
5. Friends scan too → shared cart.
6. Confirms order → enters table code (first time only) → order goes to kitchen.
7. Watches live tracker. Can add more items any time (goes to the same table bill).
8. Taps "Request bill" → chooses split → pays cash/card/JazzCash → digital receipt.
9. Gives feedback → earns loyalty points.

### B. Takeaway
Website → menu → cart → name + phone → pickup time (ASAP or scheduled) → tracking page → WhatsApp "ready for pickup".

### C. Delivery
Website → cart → address + map pin (Pandak/Haripur delivery zones with fees) → cash on delivery or online → tracking: Cooking → Out for delivery → Delivered.

### D. Waiter-assisted
Waiter opens `/staff` → selects table → takes order on phone → same flow into kitchen. Good for elderly customers or large families.

---

## 5. Order state machine (the heart of the system)

```
PLACED ──► ACCEPTED ──► PREPARING ──► READY ──► SERVED / PICKED_UP / OUT_FOR_DELIVERY ──► COMPLETED
   │           │
   └► REJECTED └► CANCELLED (with reason, by staff only after accept)
```

- Every change is saved in `order_events` (who, when). This gives real prep times, kitchen performance and a full audit trail.
- Each **item** also has its own status per station (pizza station, grill, fryer, drinks), so a table order is READY only when all items are.
- Duplicate-submit protection: every cart submit carries an idempotency key.
- **Orders can never be deleted.** The database blocks DELETE and TRUNCATE on `orders`, `order_items` and `order_events`. To stop an order, staff set it to CANCELLED or REJECTED with a reason, so the full history stays for reports and disputes.

---

## 6. Screens

### Customer website (`/`)
1. **Home** — fire hero with slow-motion grill video, "Order now" + "Book a table", live busy-meter, signature dishes, deals, categories, story teaser, reviews, location/hours.
2. **Menu** (`/menu`) — sticky category bar, search, filters (spicy, veg, deals), item cards with sizes/prices, sold-out state.
3. **Item sheet** — photo, description, size, add-ons, spice slider, notes, quantity, "goes well with".
4. **Cart & Checkout** — order type, details, payment, summary.
5. **Track** (`/track/[id]`) — stages, ETA, items, call restaurant.
6. **Deals**, **Our Story**, **Contact & Location**, **Account** (orders, points, favourites).

### QR dining app (`/t/[code]`)
Bottom tabs: **Menu · Assistant · Cart · My Table**
- Welcome screen (table number, Wi-Fi password copy, language)
- Group cart with avatars
- "My Table": live order status for everything ordered, service buttons, bill, split, feedback

### Kitchen Display (`/kitchen`)
- Columns: **New · Cooking · Ready**, or one screen per station
- Ticket card: table/takeaway/delivery badge, items, notes in red, live timer with color
- Tap to accept / bump item / mark ready; sound alert on new order
- 86 (sold-out) toggle panel; offline-capable PWA

### Staff app (`/staff`)
- Live table map, service-request inbox, take order, mark served, close bill, record cash/card/JazzCash payment, reset table session

### Admin (`/admin`)
- **Live**: today's sales, orders, active tables, average prep time, delayed orders
- **Menu manager**: categories, items, variants, add-ons, photos, prices, availability schedule (e.g. breakfast only)
- **Tables & QR**: create tables, generate/print QR stand PDFs, rotate table codes, Wi-Fi settings
- **Staff**: accounts, roles (owner, manager, cashier, waiter, chef), shifts
- **Reports**: sales by day/hour/item, top combos, prep-time by station, feedback, repeat customers
- **Inventory (phase 4)**: stock items, recipe usage, low-stock alerts
- **Loyalty & deals**: points rules, coupons, birthday offers
- **Settings**: tax, service charge, delivery zones/fees, opening hours, payment methods

---

## 7. Database (Supabase / Postgres)

| Table | Purpose |
|---|---|
| `settings` | Restaurant name, hours, tax %, service charge, Wi-Fi SSID/password |
| `staff` | Users + role (owner/manager/cashier/waiter/chef) |
| `tables` | Number, area, capacity, public `qr_code` (random, not the DB id), current `table_pin` |
| `dining_sessions` | Opened when table becomes active; holds the group cart; closed by staff |
| `session_guests` | People who joined a session (anonymous nickname or customer) |
| `menu_categories` | Pizza, Burgers, Wraps, Wings, Broast, Pasta, Rice, Desserts, Drinks |
| `menu_items` | Name (EN/UR), description, photo, base price, station, prep minutes, tags |
| `item_variants` | Small / Medium / Large / XL with price |
| `modifier_groups`, `modifiers` | Extra cheese, sauces, spice level, with price and min/max rules |
| `stations` | Pizza oven, grill, fryer, drinks |
| `orders` | Type, table/session, customer, totals, status, payment status, ETA |
| `order_items` | Item, variant, modifiers snapshot, qty, price snapshot, station, item status |
| `order_events` | Status history with timestamp + actor |
| `service_requests` | Waiter, water, bill etc., with status and response time |
| `payments` | Method, amount, reference, verified by |
| `customers` | Phone, name, birthday, points |
| `loyalty_transactions` | Points earned/spent |
| `coupons`, `deals` | Offers and combos |
| `feedback` | Ratings per order, comment, resolved flag |
| `delivery_zones` | Area name, fee, min order |
| `inventory_items`, `recipe_items` | Phase 4 |

Security: Row Level Security on every table. Customers can only see their own session/orders; prices are always recalculated on the server, never trusted from the browser.

---

## 8. Tech architecture

```
Customer phone ─┐
Kitchen tablet ─┼──► Next.js 16 (App Router)
Staff phone ────┤      • Server Components (menu, pages)
Admin laptop ───┘      • Server Actions (place order, update status)
                       • Route Handlers (webhooks: JazzCash/Easypaisa, WhatsApp)
                       • proxy.ts (protect /kitchen /staff /admin)
                              │
                              ▼
                    Supabase: Postgres + Realtime + Auth + Storage
                              │
                              ├─► AI assistant (LLM with menu as tools, server-side only)
                              └─► WhatsApp Cloud API (receipts, ready alerts)
```

Libraries: Tailwind 4, Zustand (cart state), Zod (validation), `qrcode` (QR generation), Framer Motion (animations), Supabase JS client, next-intl or simple dictionary for EN/Urdu (RTL support for Urdu).

### Folder structure
```
app/
  (site)/            page.tsx, menu/, deals/, story/, contact/, checkout/, track/[id]/, account/
  t/[code]/          QR dining app
  kitchen/           KDS
  staff/             waiter app
  admin/             dashboard (menu, tables, staff, reports, settings)
  api/               webhooks only
components/
  ui/                button, card, sheet, badge, input...
  menu/  cart/  order/  kitchen/  admin/
lib/
  supabase/          server + browser clients
  orders/            state machine, ETA engine, pricing
  i18n/              en.ts, ur.ts
  qr/                table QR + Wi-Fi QR payloads
types/
supabase/migrations/ SQL schema + seed (real Love n' Grill menu)
```

---

## 9. Build roadmap

### Phase 1 — Foundation + customer website (Week 1–2)
- Design tokens in `globals.css` from DESIGN.md, fonts (Playfair Display + Barlow)
- UI kit: button, card, sheet, input, badge, tabs
- Supabase project, schema, seed with the real menu from lovengrill.pk
- Home, Menu, Item sheet, Cart, Checkout (takeaway + delivery), Story, Contact
- EN/Urdu toggle

### Phase 2 — QR dining + live orders (Week 3–4)
- Tables + QR generator + printable stand PDF (Order QR + Wi-Fi QR + table code)
- `/t/[code]` app: session, group cart, place order, table PIN lock
- Order state machine + `order_events`
- Kitchen Display with realtime + sound + timers
- Live tracking page with ETA engine v1 (configured prep times)

### Phase 3 — Staff + service (Week 5)
- Staff login & roles, table map, service requests with escalation
- Waiter-assisted ordering, mark served, close bill, payments (cash/card/wallet manual verify)
- Split bill, digital receipt, feedback flow

### Phase 4 — Admin + intelligence (Week 6–7)
- Admin dashboard, menu manager, table/QR manager, staff manager, settings
- Reports: sales, top items, prep times, feedback
- ETA engine v2 (learns from real `order_events`)
- Inventory + low-stock alerts

### Phase 5 — Delight + growth (Week 8+)
- AI food assistant (EN/Urdu)
- Loyalty points, birthday rewards, reorder "my usual"
- WhatsApp notifications, online payment webhooks (JazzCash/Easypaisa)
- Captive portal welcome page (if router supports it)
- Offline PWA for kitchen, load-shedding mode

**Working MVP (Phase 1–3): ~5 weeks for one focused developer.**

---

## 10. Hardware the restaurant needs

| Item | Purpose | Approx. note |
|---|---|---|
| 1 Android tablet (10") + wall mount | Kitchen display | Cheap tablets are fine |
| Staff phones | Waiter app | Their own phones work |
| Router with guest network | Customer Wi-Fi isolated from staff network | Captive portal needs OpenWRT/MikroTik-type router |
| UPS for router | Keeps Wi-Fi during load-shedding | Important in Haripur |
| Acrylic table stands | Printed QR + Wi-Fi QR + table code | Generated by the admin panel |
| Optional thermal printer | Kitchen slip backup | Phase 5 |

---

## 11. Honest limits (tell the client upfront)

- **A QR cannot connect a phone to Wi-Fi automatically.** It shows a one-tap "Join" prompt (works on modern iPhone and Android cameras). A single QR cannot both join Wi-Fi and open the menu, so use 2 QRs.
- **Captive portal** only works if the router supports it.
- **Online payments** need a JazzCash/Easypaisa merchant account; until then, staff mark wallet payments as verified manually.
- **ETA** is estimated from configured times at first; it becomes accurate after a few weeks of real data.
- **Free hosting tiers** are fine for building and testing; budget a small monthly cost for production reliability.

---

## 12. Next step

Start **Phase 1, step 1**: set up design tokens + fonts from DESIGN.md, build the UI kit, then the homepage. In parallel, collect from the owner:
1. Full menu with current prices, sizes and add-ons (and photos if they have them)
2. Number of tables and their layout
3. Wi-Fi network name/password for the guest network
4. Delivery areas and fees
5. Logo files and brand photos
