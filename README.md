# Air Dalam Tin POS

A point-of-sale web app for **Air Dalam Tin**: one Android tablet runs the cashier POS, and the owner watches sales live from a phone.

> **Current status: Phase 1 (design & UI preview).**
> Everything you see uses **sample data** kept in the browser. Nothing is saved to a database yet, and nothing is shared between devices yet.

---

## Run it on your computer

You need [Node.js](https://nodejs.org) version 20 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open the address it prints (usually http://localhost:5173).
To try it on your tablet or phone, connect it to the **same Wi-Fi** and open the "Network" address that `npm run dev` prints.

On the login screen choose **Cashier** (POS) or **Owner** (dashboard).

Other commands:

| Command | What it does |
| --- | --- |
| `npm run build` | Checks the code for errors and builds the production version into `dist/` |
| `npm run preview` | Serves the production build locally |
| `npm run lint` | Checks code style |

---

## What works in Phase 1, and what doesn't yet

| Feature | Status |
| --- | --- |
| Dark design system, responsive layouts (phone, tablet portrait/landscape, desktop) | ✅ Working |
| Cashier POS: categories, search, cart, quantities, discount, checkout screens | ✅ Working on sample data |
| Unfinished order kept after reload / closing the tab | ✅ Working (saved on that device) |
| Double-tap protection on "Complete sale" | ✅ Working |
| Owner dashboard, reports, charts, date filters | ✅ Working on sample data |
| Sales history: search, filters, details, **CSV export** | ✅ Working on sample data |
| Products, categories, inventory: add / edit / archive / stock updates | ✅ Working on sample data, **lost on reload** |
| Online / offline indicator | ✅ Real browser detection |
| Web Bluetooth support check (printer page) | ✅ Real browser detection |
| Receipt preview (58mm / 80mm) | ✅ Working (preview only) |
| Real sign-in, owner/cashier security | ⏳ Phase 2 (Supabase Auth + Row Level Security) |
| Saving to a database | ⏳ Phase 2–3 |
| Live sync tablet → phone | ⏳ Phase 4 (Supabase Realtime) |
| Bluetooth receipt printing | ⏳ Phase 5 (needs your printer for testing) |
| Installable app + offline mode | ⏳ Phase 6 |

The **Owner / Cashier** choice on the login screen is a preview switch only. It is **not** security. Real permissions are enforced by the database from Phase 2.

QR and card payments are **recorded**, not processed. The cashier takes payment on your own DuitNow QR or card terminal and then presses "Complete sale".

---

## Folder structure

```
src/
  app/                 App start-up and page routes (who can open which page)
  components/
    ui/                Buttons, cards, inputs, dialogs, toasts — the design system
    layout/            Sidebar, bottom navigation, top bar
    charts/            Trend, donut and bar charts (hand-built SVG)
    domain/            Shared business pieces: date filter, payment badges, top products…
    brand/             Logo and drink-cup illustration
  features/            One folder per screen
    auth/              Login
    pos/               Cashier POS, cart, discount, checkout (+ cartMath.ts price rules)
    dashboard/         Owner dashboard
    sales/             Sales history, transaction details, CSV export
    products/          Product management
    categories/        Category management
    inventory/         Stock levels and movements
    reports/           Sales reports
    settings/          Settings hub, printer, users, business
    printing/          Receipt layout + preview (kept separate for Phase 5)
  store/
    demoStore.ts       PHASE 1 ONLY: in-memory sample database (replaced by Supabase)
    session.tsx        PHASE 1 ONLY: demo sign-in (replaced by Supabase Auth)
    cart.tsx           Current order, saved on the device
    connection.ts      Online/offline status
  data/sampleData.ts   PHASE 1 ONLY: generated sample products and sales
  lib/                 Money/date formatting, analytics, CSV helpers
  types/               Shared data shapes (Product, Transaction, …)
  index.css            Design tokens: every colour, radius and shadow
```

Money is stored as whole **sen** (RM16.00 = `1600`) so totals never have rounding errors.

## Tech

React 19 · TypeScript · Vite · Tailwind CSS 4 · Lucide icons · React Router. Supabase is added in Phase 2. Hosting is on Vercel (`vercel.json` is already set up so page links work after a refresh).
