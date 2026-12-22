import taps from '../../public/ui/taps.json'
import { EASE, kf } from '../theme'
import type { Images, UiName } from './assets'

type Box = { x: number; y: number; w: number; h: number }
const T = taps as unknown as { tab: Record<string, Box>; ph: Record<string, Box>; clock: string }
export const CLOCK_TEXT = T.clock

export type Press = { at: number; box: Box; to: UiName }
export type DeviceScript = { first: UiName; presses: Press[]; cssW: number; cssH: number }

/**
 * The live demo. Each press is a real button in the app; `to` is the real screen
 * the app showed right after that press. Frames are absolute (30 fps).
 */
export const TABLET: DeviceScript = {
  first: 'tab-start',
  cssW: 1280,
  cssH: 800,
  presses: [
    // Scene 3: categories, drinks, order, checkout
    { at: 292, box: T.tab.pos, to: 'tab-pos' },
    { at: 326, box: T.tab.milky, to: 'tab-milky' },
    { at: 356, box: T.tab.drink1, to: 'tab-drink1' },
    { at: 388, box: T.tab.yakult, to: 'tab-yakult' },
    { at: 416, box: T.tab.drink2, to: 'tab-drink2' },
    { at: 444, box: T.tab.pay, to: 'tab-pay' },
    { at: 466, box: T.tab.cash30, to: 'tab-cash30' },
    { at: 486, box: T.tab.complete, to: 'tab-complete' },
    // Scene 4: back to a new order, then the sales dashboard
    { at: 528, box: T.tab.neworder, to: 'tab-neworder' },
    { at: 556, box: T.tab.dash, to: 'tab-dash' },
    { at: 616, box: T.tab.month, to: 'tab-month' },
  ],
}
export const PHONE: DeviceScript = {
  first: 'ph-start',
  cssW: 390,
  cssH: 797,
  presses: [
    { at: 772, box: T.ph.week, to: 'ph-week' },
    { at: 840, box: T.ph.sales, to: 'ph-sales' },
  ],
}

const SWAP = 4 // the app answers a few frames after the press
const FADE = 5

/**
 * Draw one device screen for frame f: the app screen (cross-fading to the next
 * one as the real app does), the pressed button sinking in, the ripple and the
 * touch cursor. Coordinates are app CSS pixels; `k` is canvas px per CSS px.
 */
export function drawUi(ctx: CanvasRenderingContext2D, imgs: Images, s: DeviceScript, f: number, k: number, top = 0) {
  const W = s.cssW * k
  const H = s.cssH * k
  // which screen is up
  let cur: UiName = s.first
  let prev: UiName | null = null
  let swapAt = -999
  for (const p of s.presses) {
    if (f >= p.at + SWAP) {
      prev = cur
      cur = p.to
      swapAt = p.at + SWAP
    }
  }
  ctx.save()
  ctx.translate(0, top)
  ctx.beginPath()
  ctx.rect(0, 0, W, H)
  ctx.clip()
  const fadeT = Math.min(1, (f - swapAt) / FADE)
  if (prev && fadeT < 1) {
    ctx.globalAlpha = 1
    ctx.drawImage(imgs[prev], 0, 0, W, H)
    ctx.globalAlpha = EASE(Math.max(0, fadeT))
  }
  ctx.drawImage(imgs[cur], 0, 0, W, H)
  ctx.globalAlpha = 1

  // pressed button sinks in
  for (const p of s.presses) {
    const t = f - p.at
    if (t < -3 || t > SWAP) continue
    const sink = kf(t, [[-3, 0], [0, 1], [SWAP, 0.6]])
    const b = p.box
    const src = imgs[cur]
    const sx = src.width / s.cssW
    const sc = 1 - 0.06 * sink
    const cx = (b.x + b.w / 2) * k
    const cy = (b.y + b.h / 2) * k
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sc, sc)
    ctx.drawImage(src, b.x * sx, b.y * sx, b.w * sx, b.h * sx, (-b.w / 2) * k, (-b.h / 2) * k, b.w * k, b.h * k)
    ctx.fillStyle = `rgba(0,0,0,${0.22 * sink})`
    roundRect(ctx, (-b.w / 2) * k, (-b.h / 2) * k, b.w * k, b.h * k, 10 * k)
    ctx.fill()
    ctx.restore()
  }
  // ripple
  for (const p of s.presses) {
    const t = f - p.at
    if (t < 0 || t > 16) continue
    const q = EASE(t / 16)
    const cx = (p.box.x + p.box.w / 2) * k
    const cy = (p.box.y + p.box.h / 2) * k
    ctx.beginPath()
    ctx.arc(cx, cy, (14 + q * 46) * k, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(140,207,240,${0.9 * (1 - q)})`
    ctx.lineWidth = 3 * k
    ctx.stroke()
    ctx.fillStyle = `rgba(140,207,240,${0.18 * (1 - q)})`
    ctx.fill()
  }
  drawCursor(ctx, s, f, k)
  ctx.restore()
}

function centre(b: Box) {
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 }
}

/** The touch cursor glides to each button, dips as it presses, and rests between. */
function drawCursor(ctx: CanvasRenderingContext2D, s: DeviceScript, f: number, k: number) {
  const ps = s.presses
  // split into runs: a long gap means the cursor leaves and comes back
  let x = 0
  let y = 0
  let vis = 0
  let press = 0
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i]
    const c = centre(p.box)
    const prev = ps[i - 1]
    const startOfRun = !prev || p.at - prev.at > 60
    const next = ps[i + 1]
    const endOfRun = !next || next.at - p.at > 60
    const arrive = p.at - 4
    const leave = startOfRun ? arrive - 26 : prev!.at + 8
    const from = startOfRun ? { x: c.x + 140, y: c.y + 120 } : centre(prev!.box)
    if (f >= leave - 8 && f <= (endOfRun ? p.at + 22 : next!.at)) {
      const m = kf(f, [[leave, 0], [arrive, 1]], EASE)
      x = from.x + (c.x - from.x) * m
      y = from.y + (c.y - from.y) * m
      // a little arc on the way
      y -= Math.sin(m * Math.PI) * 18
      vis = Math.min(startOfRun ? kf(f, [[leave - 8, 0], [leave + 2, 1]]) : 1, endOfRun ? kf(f, [[p.at + 10, 1], [p.at + 22, 0]]) : 1)
      press = kf(f - p.at, [[-4, 0], [0, 1], [4, 0]])
    }
  }
  if (vis <= 0) return
  const r = 13 * k * (1 - 0.18 * press)
  ctx.save()
  ctx.globalAlpha = vis
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 10 * k
  ctx.shadowOffsetY = 3 * k
  ctx.beginPath()
  ctx.arc(x * k, y * k, r, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.88)'
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.lineWidth = 2.5 * k
  ctx.strokeStyle = '#8CCFF0'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(x * k, y * k, r * 0.32, 0, Math.PI * 2)
  ctx.fillStyle = '#8CCFF0'
  ctx.fill()
  ctx.restore()
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** iPhone status bar (the app uses a black one) with the Dynamic Island. */
export function drawStatusBar(ctx: CanvasRenderingContext2D, k: number, w: number) {
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, w * k, 47 * k)
  ctx.fillStyle = '#fff'
  ctx.font = `600 ${16 * k}px "Inter Variable", sans-serif`
  ctx.textBaseline = 'middle'
  ctx.fillText(CLOCK_TEXT, 46 * k, 24 * k)
  // signal
  const sx = (w - 98) * k
  for (let i = 0; i < 4; i++) {
    roundRect(ctx, sx + i * 4.6 * k, (28 - 3 - i * 2.3) * k, 3 * k, (4 + i * 2.3) * k, 0.8 * k)
    ctx.fill()
  }
  // wifi
  ctx.beginPath()
  ctx.lineWidth = 1.9 * k
  ctx.strokeStyle = '#fff'
  for (const r of [3.6, 7.2]) {
    ctx.beginPath()
    ctx.arc((w - 70) * k, 30 * k, r * k, Math.PI * 1.25, Math.PI * 1.75)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc((w - 70) * k, 30 * k, 1.4 * k, 0, Math.PI * 2)
  ctx.fill()
  // battery
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'
  ctx.lineWidth = 1 * k
  roundRect(ctx, (w - 56) * k, 18.5 * k, 25 * k, 12 * k, 3.5 * k)
  ctx.stroke()
  roundRect(ctx, (w - 54) * k, 20.5 * k, 19 * k, 8 * k, 2 * k)
  ctx.fill()
  // island
  ctx.fillStyle = '#000'
  roundRect(ctx, (w / 2 - 61) * k, 11 * k, 122 * k, 35 * k, 17.5 * k)
  ctx.fill()
}
