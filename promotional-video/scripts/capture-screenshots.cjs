// Takes the promo screenshots from the REAL app, running locally against the
// local test database filled by demo-data/seed-local-demo.sql (demo data only).
// Needs: the app built and served at http://127.0.0.1:4173 (npx vite preview).
const { chromium } = require('playwright')
const path = require('path')
const fs = require('fs')

const OUT = path.join(__dirname, '..', 'public', 'screenshots')
const URL = 'http://127.0.0.1:4173/'
const CLOCK = new Date('2026-12-22T21:20:00+08:00') // a busy evening at the event
const boxes = {}

async function login(ctx, email, home) {
  const p = await ctx.newPage()
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message))
  await p.clock.install({ time: CLOCK })
  await p.goto(URL)
  await p.getByLabel('Email').fill(email)
  await p.getByLabel('Password').fill('test-password-123')
  await p.getByRole('button', { name: 'Sign in' }).click()
  await p.waitForURL('**/' + home)
  await p.waitForTimeout(2500)
  return p
}
async function shot(p, name) {
  await p.waitForTimeout(700)
  await p.screenshot({ path: path.join(OUT, name + '.png') })
  console.log('saved', name)
}
async function box(p, name, loc) {
  const b = await loc.boundingBox()
  boxes[name] = b && { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height }
}

;(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  const b = await chromium.launch()
  const opts = { timezoneId: 'Asia/Kuala_Lumpur', locale: 'en-MY', deviceScaleFactor: 2 }

  // ---------- Tablet (portrait), cashier ----------
  const tab = await b.newContext({ ...opts, viewport: { width: 800, height: 1280 } })
  const t = await login(tab, 'cashier@test.local', 'pos')
  const mode = process.argv[2] || 'all'
  if (mode === 'probe') { await shot(t, 'probe'); await b.close(); return }

  await shot(t, 't01-pos')
  const drink = (n) => t.getByRole('button', { name: new RegExp('^Add ' + n + ',') }).first()
  await box(t, 'tap1', drink('Mango Milky')); await drink('Mango Milky').click(); await shot(t, 't02-pos-1')
  await box(t, 'tap2', drink('Peach Sparkle')); await drink('Peach Sparkle').click()
  await box(t, 'tap3', drink('Lychee Milky')); await drink('Lychee Milky').click(); await shot(t, 't03-pos-3')
  const bar = t.getByRole('button', { name: /View order/ })
  await box(t, 'tapBar', bar); await bar.click(); await shot(t, 't04-cart')
  const pay = t.getByRole('button', { name: 'Pay Now' })
  await box(t, 'tapPay', pay); await pay.click(); await shot(t, 't05-checkout')
  const split = t.getByRole('radio', { name: 'Split' })
  await box(t, 'tapSplit', split); await split.click()
  await t.getByPlaceholder('How much in cash?').fill('10'); await shot(t, 't06-split')
  const done = t.getByRole('button', { name: /Complete sale/ })
  await box(t, 'tapComplete', done); await done.click()
  await t.getByText('Payment recorded').waitFor(); await shot(t, 't07-done')


  // Receipt preview (the printer is in test mode here: nothing is printed)
  await t.getByRole('button', { name: /Receipt \(test print\)|Print receipt/ }).click()
  await t.waitForTimeout(1200); await shot(t, 'f01-receipt')
  await t.keyboard.press('Escape'); await t.waitForTimeout(500)
  const again = t.getByRole('button', { name: 'New order' }); if (await again.isVisible()) await again.click()
  await t.waitForTimeout(800)

  // Close-shift report (opened, not confirmed)
  await t.getByRole('button', { name: 'Close shift' }).first().click(); await t.waitForTimeout(1500); await shot(t, 'f02-close-shift')
  await t.keyboard.press('Escape'); await t.waitForTimeout(800)

  // Offline: the sale is kept on the tablet and uploaded later
  await tab.setOffline(true); await t.waitForTimeout(2500); await shot(t, 'f03-offline-pos')
  await drink('Lemon Tea').click(); await t.getByRole('button', { name: /View order/ }).click()
  await t.getByRole('button', { name: 'Pay Now' }).click(); await t.getByRole('radio', { name: 'QR Pay' }).click()
  await t.waitForTimeout(500); await shot(t, 'f04-offline-checkout')
  await t.getByRole('button', { name: /Complete sale/ }).click(); await t.waitForTimeout(1500); await shot(t, 'f05-offline-done')
  await tab.setOffline(false); await t.waitForTimeout(6000)

  fs.writeFileSync(path.join(OUT, 'taps.json'), JSON.stringify(boxes, null, 2))

  // ---------- Phone, owner ----------
  const ph = await b.newContext({ ...opts, viewport: { width: 390, height: 797 } })
  const p = await login(ph, 'owner@test.local', 'dashboard')
  await shot(p, 'p01-dash')
  await p.setViewportSize({ width: 390, height: 3000 }); await p.waitForTimeout(2500); await shot(p, 'p02-dash-tall')
  await p.setViewportSize({ width: 390, height: 797 })
  await p.goto(URL + 'reports'); await p.waitForTimeout(3000); await p.getByText('This month', { exact: true }).first().click(); await p.waitForTimeout(2500); await shot(p, 'p03-reports')
  await p.setViewportSize({ width: 390, height: 3200 }); await p.waitForTimeout(2500); await shot(p, 'p04-reports-tall')
  await p.setViewportSize({ width: 390, height: 797 })
  await p.goto(URL + 'sales'); await p.waitForTimeout(3000); await shot(p, 'p05-sales')
  await b.close()
})()
