# Air Dalam Tin POS

A point-of-sale web app for **Air Dalam Tin**. A tablet (or your phone) runs the cashier POS, and the owner watches sales live from a phone. Every sale is saved in **your own Supabase database**, and all devices update in real time.

- **One phone is enough.** Log in as the owner and switch between **Owner** (dashboard) and **Cashier** (POS) with one tap.
- **Training mode** lets you make test sales and load sample data. Sample sales are kept apart from real sales and can be deleted safely.
- **Installable app (PWA).** Add it to your home screen; it opens full screen and works offline for taking orders.

---

## Status: what works, and what still needs checking

| Feature | Status |
| --- | --- |
| Login (email + password), owner / cashier roles | ✅ Working, tested |
| Cashier POS: cart, quantities, discounts, cash / QR / card, change calculation | ✅ Working, tested |
| Sales saved in Supabase (prices checked by the database, never duplicated) | ✅ Working, tested |
| Owner dashboard updates live when a sale is made on another device | ✅ Working, tested |
| Sales history, search, CSV export, transaction details, void (owner) | ✅ Working, tested |
| Products, categories, photos (uploaded to Supabase Storage), inventory | ✅ Working, tested |
| Sales reports | ✅ Working, tested |
| Training mode, generate sample sales, reset sample data | ✅ Working, tested |
| Open shift (opening cash), close shift with cash count, close-shift report | ✅ Working, tested (report printed in test mode only) |
| Cash management (pay in / pay out) during a shift | ✅ Working, tested |
| Refunds (owner: any sale, cashier: today's sales): choose drinks, refund by cash or QR, refund slip on request | ✅ Working, tested (slip printed in test mode only) |
| Offline sales queue (sale saved on device, uploaded when back online) | ✅ Working, tested (simulated offline in a browser) |
| Install as app (PWA) | ✅ Built. Check it on your own phone after deploying |
| Receipt preview and **printer test mode** (no printer needed) | ✅ Working, tested |
| **Bluetooth receipt printing** | ✅ Printed on a real JK-5802P (shows as MPT-II) from Chrome on an Android tablet. Other printers: do a test print. See [Printing](#printing) |

"Tested" means checked by automated tests against a real Supabase database (database rules, live updates) and a real browser on a phone-sized and tablet-sized screen. It has not yet been tried on your own Android tablet or phone.

Not included, as agreed: payment processing (the app records QR / card payments, it does not charge them), several shops, events or franchises.

---

## Deploy it (about 20 minutes, no coding)

You will set up two free services:

- **Supabase** holds the database, logins and photos.
- **Vercel** hosts the app at a web address you open on the phone.

### Step 1: Create the Supabase project

1. Go to **supabase.com**, sign in, and click **New project**.
2. Name it `air-dalam-tin`, choose a strong database password (save it somewhere safe), and pick the region **Southeast Asia (Singapore)**.
3. Wait until the project is ready (1–2 minutes).

### Step 2: Create the database tables

1. In your Supabase project open **SQL Editor** → **New query**.
2. Open the file [`supabase/migrations/20261211000001_init.sql`](supabase/migrations/20261211000001_init.sql) in this repository on GitHub, click **Raw**, select everything and copy it.
3. Paste it into the SQL Editor and click **Run**. It should say *Success. No rows returned*.

4. Click **New query** again and do the same with the second file, [`supabase/migrations/20261212000001_explicit_grants.sql`](supabase/migrations/20261212000001_explicit_grants.sql). It gives signed-in users access to the tables (the security rules still apply). Some new Supabase projects don't grant this automatically. This file is safe to run more than once.
5. Do the same with [`supabase/migrations/20261213000001_menu.sql`](supabase/migrations/20261213000001_menu.sql) (the Air Dalam Tin menu: 27 drinks in 6 colour categories) and then [`supabase/migrations/20261214000001_shifts.sql`](supabase/migrations/20261214000001_shifts.sql) (Open shift / Close shift), then [`supabase/migrations/20261215000001_refunds.sql`](supabase/migrations/20261215000001_refunds.sql) (refunds), and last [`supabase/migrations/20261222000001_split_payment.sql`](supabase/migrations/20261222000001_split_payment.sql) (split payment: part cash, part QR). If Supabase shows *"Potential issue detected … without RLS"* for the menu file, choose **Run without RLS**: the warning is about two temporary helper tables that are deleted as soon as the file finishes.

This creates the tables, the security rules (Row Level Security), the sale-saving function, live updates, the photo storage, and your starting menu (10 drinks in 7 categories), which you can edit later in the app.

> If login says *"not allowed to read the database tables"* or *"This account has no profile yet"*, run the second file. It also creates missing profiles, and makes the oldest account the owner if there is no owner yet.

> Developers can do the same with the Supabase CLI: `npx supabase link --project-ref <ref>` then `npx supabase db push`.

### Step 3: Switch off public sign-up

In Supabase go to **Authentication** → **Sign In / Providers** (on some versions: **Providers → Email**), turn **off** “Allow new users to sign up”, and save. Only accounts you create can log in.

### Step 4: Create the accounts. Create YOUR owner account first.

**The first account created becomes the owner.** Every later account becomes a cashier. You can change roles later in the app.

1. Go to **Authentication** → **Users** → **Add user** → **Create new user**.
2. Enter **your** email and a password, tick **Auto Confirm User**, and click **Create user**. This is the owner.
3. (Optional) Repeat for the cashier tablet, for example `cashier@yourshop.com`.

### Step 5: Copy the two connection values

In Supabase open **Project Settings** → **API** (or **API Keys**) and copy:

- **Project URL**, for example `https://abcdefgh.supabase.co`
- the **anon public** key, or the **publishable** key (starts with `sb_publishable_`)

> 🔒 **Never** copy the **service_role** / **secret** key into Vercel or the app. That key bypasses all security rules. The app never needs it.

### Step 6: Put the app on Vercel

1. Go to **vercel.com** and sign in with GitHub.
2. Click **Add New… → Project** and import the `Air-Dalam-Tin-POS` repository. Vercel detects **Vite** automatically; leave the build settings as they are.
3. Open **Environment Variables** and add both values:

   | Name | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | your Project URL |
   | `VITE_SUPABASE_ANON_KEY` | your anon / publishable key |

4. Click **Deploy**. After a minute you get an address like `https://air-dalam-tin-pos.vercel.app`.

If you forget the variables, the app shows a **Setup required** screen. Add them under **Settings → Environment Variables**, then **Deployments → ⋯ → Redeploy**.

### Step 7: Tell Supabase your app's address

In Supabase go to **Authentication** → **URL Configuration**, set **Site URL** to your Vercel address, and add the same address under **Redirect URLs**. Save.

### Step 8: Try it on your phone

1. Open your Vercel address in **Chrome** (Android) or **Safari** (iPhone) and log in with the owner account.
2. Install it: Chrome **⋮ → Install app**. Safari **Share → Add to Home Screen**. The app's **More** page also has an Install button.
3. Go to **More → Sample data & training**, switch **Training mode** on, and tap **Generate** to fill the dashboard with sample sales.
4. Tap **Cashier** (bottom bar) → add drinks → **Pay Now** → choose payment → **Complete TEST sale**.
5. Tap **Dashboard**: the sale is counted. Check **Sales** and **More → Sales reports**.
6. To check live updates, open the app on a second device (or a computer browser). A sale on one appears on the other within a second or two.

**Before your first real event:** turn Training mode **off** on every device (yellow banner gone), and optionally delete the sample sales on the Sample data page. Real sales are never deleted by that button.

---

## Using it day to day

- **Owner on one phone:** the bottom bar has **Dashboard** and **Cashier**. On a tablet or computer, use the **Owner | Cashier** switch at the top.
- **Cashier tablet:** log in with the cashier account. Cashiers can sell, print and see **today's** sales only. The database enforces this, not just the screen.
- **No internet?** The POS keeps working. Sales are saved on the device with a temporary number and uploaded automatically when the internet returns, then get their real receipt number. The status dot at the top shows **Offline · N saved**; tap it to see the queue. While offline, the dashboard cannot show other devices' sales.
- **Open shift / Close shift:** before selling, the POS asks the cashier to **Open shift** and enter the cash already in the drawer (opening cash). Every sale is counted in that shift. At closing time tap **Close shift** on the POS (or **Shifts** in the menu), count the cash in the drawer, and close it. The app prints the **close-shift report**: orders, net sales, cash / QR / card, expected cash vs counted cash (over or short) and drinks sold. Old reports can be reprinted from **Shifts**. Opening and closing a shift needs internet; if the internet is down when you open the stall, you can still sell offline and open the shift once it is back.
- **Order slip:** with a Bluetooth printer, the order slip (drinks to make) prints by itself after each sale; turn it off in Printer settings. The customer receipt prints automatically only if that option is on; otherwise tap **Receipt** after the sale.
- **Reprint:** open a sale in **Sales** and tap **⋮** (top right). **Reprint Order** prints the order slip (drinks to make, no prices). **Reprint Receipt** prints the customer receipt. In printer test mode the slip is shown on screen instead.
- **Refund:** open the sale in **Sales** and tap **Refund drinks**. The owner can refund any sale; a cashier can refund today's sales. Choose which drinks and how many, then whether the money goes back in **cash** or by **QR**. The app works out the amount (including any discount), puts the drinks back in stock, counts the refund in the open shift (cash refunds lower the expected cash). A refund slip is printed only if you tap **Print**. **Void** (owner only) is for a sale entered by mistake; once a sale has a refund it can no longer be voided. Sales totals and reports show sales after refunds.
- **Training mode** is per device. Test sales get `TEST-` receipt numbers, never change stock, and only show on devices in training mode.
- **Add another user:** **More → Users & permissions → Add user** shows the steps (accounts are created in Supabase).

---

## Printing

Printing is split into separate parts so the printer can be changed later without touching the POS:

1. `receiptFormat.ts` lays out the receipt text for 58 mm or 80 mm paper.
2. `escpos.ts` turns that text into ESC/POS printer commands.
3. `transports.ts` sends the bytes: **Test mode** (on screen) or **Bluetooth**.

- **Test mode (default)** needs no printer. *Print* shows the receipt on screen, and **More → Printer settings** lists each print job with its byte count and raw data.
- **Bluetooth** uses Web Bluetooth. It works only in **Chrome on Android** (and desktop Chrome), **not on iPhone/iPad**. It is written for BLE thermal printers that accept ESC/POS. It has printed on a real JK-5802P (shows as MPT-II). Many cheap printers only support “classic” Bluetooth, which browsers cannot use. When you have the printer: Printer settings → Bluetooth printer → Connect printer → Test print. The tablet remembers the printer: it reconnects by itself when the app opens or the printer is turned back on. If that Chrome cannot hand the printer back after the app was closed, one tap on **Reconnect printer** is needed. The POS screen shows a **Reconnect** strip whenever the printer is not connected. **Keep printer awake** (on by default) sends a tiny command every minute, which prints nothing, so the printer does not switch itself off between sales.
- **Speed:** the printer font is much faster than Sans-serif, which is sent as a picture. Order slips use the printer font by default (about 250 bytes instead of about 4,500). Receipts follow the **Receipt font** setting; turning the logo off also makes them faster.
- Printer settings are saved per device, so the tablet can print while your phone stays in test mode.

---

## Security, in short

- Users can only do what their role allows. This is enforced by **Row Level Security** in the database, so it holds even if someone tampers with the app.
- Sales are only created by the database function `complete_sale`. It looks up the real prices (the tablet can't change them), checks stock, and uses a unique id per checkout so a double-tap or a retried upload is recorded **once**.
- Only the public anon / publishable key is in the app. The service_role key is never used.
- Queued offline sales are never deleted automatically. A sale the server refuses stays marked **Needs attention** until the owner deals with it.

---

## For developers

Requires Node.js 20+ (and Docker, for the local database).

```bash
npm install
```

```bash
cp .env.example .env.local
```

| Command | What it does |
| --- | --- |
| `npx supabase start` | Runs a local Supabase (database, auth, realtime, storage) in Docker |
| `npx supabase db reset` | Re-creates the local database from `supabase/migrations` |
| `npm run dev` | Development server (put the local URL and anon key from `npx supabase status` in `.env.local`) |
| `npm run build` | Type-checks and builds the production app + service worker into `dist/` |
| `npm run test:db` | Database tests against the **local** Supabase: security rules, pricing, duplicates, stock, sample data, live updates |
| `npm run lint` | Lint |

Structure: `src/features/*` (screens), `src/data` (all Supabase calls), `src/store` (session, catalogue cache, live updates, offline queue, training mode), `src/features/printing` (receipt layout, ESC/POS, transports), `supabase/migrations` (the database).
