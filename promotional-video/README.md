# Air Dalam Tin POS — 40-second vertical 3D promo video

A separate project. It does **not** change the POS app, its database or its deployment.
Made with [Remotion](https://www.remotion.dev) and Three.js (real 3D models), encoded with FFmpeg.

- 1080 × 1920 (9:16), 30 fps, exactly 40 s (1200 frames), H.264 MP4, no audio
- Preview: `output/preview.mp4` (not kept in git). Final: `output/air-dalam-tin-pos-promo.mp4`

## What is in here

| Folder / file | What it is |
|---|---|
| `src/three/` | The 3D film: device models, printer, logo, timeline, live screen drawing |
| `src/three/timeline.ts` | Where every object and the camera is, frame by frame |
| `src/three/uiScript.ts` | The live demo: which real button is pressed when, and the touch cursor |
| `public/ui/` | Real app screens, one per state, taken by `scripts/capture-3d.cjs` |
| `public/brand/` | The original favicon artwork (`icon-512.png`) and mascot |
| `demo-data/seed-local-demo.sql` | Demo sales for the screens. **Local test database only** |
| `src/scenes/`, `src/components/` | The first, flat version (composition `PromoFlat`) |

## Storyboard (3D)

| Time | Scene |
|---|---|
| 0:00–0:05 | Dark studio. The favicon as a 3D tile spins in and settles |
| 0:05–0:11 | Portrait iPhone enters from the left, landscape tablet from the right |
| 0:11–0:17 | Dashboard on both. Cursor presses "This month" (tablet), "This week" and "Sales" (phone), "POS" (tablet) |
| 0:17–0:24 | Tablet POS: Milky, Mango Milky, Yakult, Strawberry Yakult Pop, then the Sales tab |
| 0:24–0:30 | The real printer (modelled from the owner's photos) wakes and prints the receipt |
| 0:30–0:35 | Both devices and the logo, synchronised 360° turns |
| 0:35–0:40 | Devices fall from above, turning, and settle under the logo |

The camera keeps the same distance and lens all the way through (no zoom): movement comes
from the camera orbiting and the objects moving.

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

   The 3D is drawn on the processor (`--gl=swangle`), so it works on any computer
   but takes a while (about 30–60 minutes for 40 seconds). On a machine without
   Chrome, Remotion downloads its own browser the first time. To use an installed
   Chrome instead, set `REMOTION_CHROME=/path/to/chrome` first.

## New screenshots (only if the app's look changes)

The screenshots come from the real app running on this computer against the
**local** Supabase test database (never the real one), filled with demo sales:

1. Start local Supabase from the repo root (`npx supabase start`).
2. Load demo data: run `demo-data/seed-local-demo.sql` in the local database.
   It refuses to run unless the local test accounts exist, and it deletes all
   sales in that database, so never run it in the real project.
3. Build and serve the app: `npm run build && npx vite preview --port 4173` (repo root).
4. Take the screens: `node scripts/capture-3d.cjs` (needs Playwright).

All names, sales and amounts in the video are demo data. The menu and prices are the real menu.
