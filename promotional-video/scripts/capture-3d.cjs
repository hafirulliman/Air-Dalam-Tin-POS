// Screens for the 3D promo, taken from the REAL app (local test database with
// demo sales from demo-data/seed-local-demo.sql). Every screen is the state right
// after the button in `taps3d.json` was pressed, so the video can replay the
// presses in order. Needs the app at http://127.0.0.1:4173 (npx vite preview).
const { chromium } = require('playwright')
const path = require('path')
const fs = require('fs')

const OUT = path.join(__dirname, '..', 'public', 'ui')
const URL = 'http://127.0.0.1:4173/'
const CLOCK = new Date() // real time, so the receipt and the screens agree
const taps = {}

async function login(ctx, email, home) {
  const p = await ctx.newPage()
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message))
  await p.goto(URL)
  await p.getByLabel('Email').fill(email)
  await p.getByLabel('Password').fill('test-password-123')
  await p.getByRole('button', { name: 'Sign in' }).click()
  await p.waitForURL('**/' + home)
  await p.waitForTimeout(3000)
  return p
}
async function shot(p, name) {
  await p.mouse.move(-10, -10)
  await p.waitForTimeout(900)
  await p.screenshot({ path: path.join(OUT, name + '.png') })
  console.log('saved', name)
}
/** Record where a button is (CSS px), press it, and save the screen after. */
async function press(p, device, name, loc, wait = 0) {
  const b = await loc.boundingBox()
  ;(taps[device] ||= {})[name] = { x: b.x, y: b.y, w: b.width, h: b.height }
  await loc.click()
  await p.waitForTimeout(wait)
  await shot(p, `${device}-${name}`)
}

;(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  const b = await chromium.launch()
  const opts = { timezoneId: 'Asia/Kuala_Lumpur', locale: 'en-MY' }

  // ---------- Tablet, landscape 1280 x 800, owner ----------
  const tab = await b.newContext({ ...opts, viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 })
  const t = await login(tab, 'owner@test.local', 'dashboard')
  await shot(t, 'tab-start')
  const chip = (pg, n) => pg.locator('[role=tab], button').filter({ hasText: new RegExp('^' + n + '$') }).first()
  const nav = (n) => t.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: n })
  // The cashier flow on the tablet: categories, drinks, order, checkout (cash)
  await press(t, 'tab', 'pos', nav('POS'))
  await press(t, 'tab', 'milky', chip(t, 'Milky'))
  await press(t, 'tab', 'drink1', t.getByRole('button', { name: /^Add Mango Milky,/ }))
  await press(t, 'tab', 'yakult', chip(t, 'Yakult'))
  await press(t, 'tab', 'drink2', t.getByRole('button', { name: /^Add Strawberry Yakult Pop,/ }))
  await press(t, 'tab', 'pay', t.getByRole('button', { name: 'Pay Now' }), 400)
  await press(t, 'tab', 'cash30', t.getByRole('button', { name: 'RM30', exact: true }))
  await press(t, 'tab', 'complete', t.getByRole('button', { name: /Complete sale/ }), 1500)
  // the receipt of this very sale, for the printer scene
  await t.getByRole('button', { name: /Receipt \(test print\)|Print receipt/ }).click()
  await t.waitForTimeout(1500)
  const paper = t.locator('[aria-label^="Receipt"]').last()
  await paper.screenshot({ path: path.join(OUT, 'receipt.png'), scale: 'device' })
  await t.keyboard.press('Escape'); await t.waitForTimeout(600)
  // the done screen is back underneath; start a new order, then the owner dashboard
  await t.waitForTimeout(6000) // let the 'test print' notice go away
  await press(t, 'tab', 'neworder', t.getByRole('button', { name: 'New order' }))
  await press(t, 'tab', 'dash', nav('Dashboard'), 3000)
  await press(t, 'tab', 'month', chip(t, 'This month'), 4000)

  // ---------- Phone 390 x 797 (iPhone app area), owner ----------
  const ph = await b.newContext({ ...opts, viewport: { width: 390, height: 797 }, deviceScaleFactor: 2 })
  const p = await login(ph, 'owner@test.local', 'dashboard')
  await shot(p, 'ph-start')
  await press(p, 'ph', 'week', chip(p, 'This week'), 3000)
  await press(p, 'ph', 'sales', p.getByRole('navigation').getByRole('link', { name: 'Sales' }).last())

  taps.clock = CLOCK.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' })
  fs.writeFileSync(path.join(OUT, 'taps.json'), JSON.stringify(taps, null, 2))
  await b.close()
})()
