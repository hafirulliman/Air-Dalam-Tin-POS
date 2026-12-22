# Air Dalam Tin POS — 40-second vertical promo video

A separate project. It does **not** change the POS app, its database or its deployment.
The video is made with [Remotion](https://www.remotion.dev) (React) and encoded with FFmpeg.

- 1080 × 1920 (9:16), 30 fps, exactly 40 s (1200 frames), H.264 MP4, no audio
- Finished video: `output/air-dalam-tin-pos-promo.mp4`

## What is in here

| Folder / file | What it is |
|---|---|
| `public/screenshots/` | Real screenshots of the app, taken by `scripts/capture-screenshots.cjs` |
| `public/brand/mascot.webp` | The original Air Dalam Tin mascot logo (copied, not changed) |
| `demo-data/seed-local-demo.sql` | Demo sales for the screenshots. **Local test database only** |
| `src/components/` | Device frames (tablet, phone), captions, wordmark, background |
| `src/scenes/` | The five scenes |
| `src/theme.ts` | Colours, timing and easing used everywhere |
| `output/` | Rendered videos |

## Storyboard

| Time | Scene |
|---|---|
| 0:00–0:04 | Brand: mascot, light-blue ring, "Air Dalam Tin / Point of Sale" |
| 0:04–0:13 | Tablet: tap 3 drinks, open the order, pay by Split, sale complete |
| 0:13–0:22 | Phone: owner dashboard, then Sales Reports |
| 0:22–0:32 | Features: Bluetooth receipts, open/close shifts, offline selling |
| 0:32–0:40 | Final: phone left, tablet right, logo and tagline |

## How to make the video again (step by step)

You only need this if you change something. Run the commands in a terminal.

1. Go into this folder and install its tools (one time):

   ```bash
   cd promotional-video
   npm install
   ```

2. Open the editor to watch it in a browser (optional):

   ```bash
   npm run studio
   ```

3. Render the finished MP4:

   ```bash
   npm run render
   ```

   On a machine without Chrome, Remotion downloads its own browser the first time.
   To use an installed Chrome instead, set `REMOTION_CHROME=/path/to/chrome` first.

## New screenshots (only if the app's look changes)

The screenshots come from the real app running on this computer against the
**local** Supabase test database (never the real one), filled with demo sales:

1. Start local Supabase from the repo root (`npx supabase start`).
2. Load demo data: run `demo-data/seed-local-demo.sql` in the local database.
   It refuses to run unless the local test accounts exist, and it deletes all
   sales in that database, so never run it in the real project.
3. Build and serve the app: `npm run build && npx vite preview --port 4173` (repo root).
4. Take the screenshots: `node scripts/capture-screenshots.cjs` (needs Playwright).

All names, sales and amounts in the video are demo data. The menu and prices are the real menu.
