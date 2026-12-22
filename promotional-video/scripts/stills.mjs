// Render a few frames as PNG for checking: node scripts/stills.mjs out_dir 100 400 ...
import { bundle } from '@remotion/bundler'
import { renderStill, selectComposition, openBrowser } from '@remotion/renderer'
import path from 'node:path'

const [out, ...frames] = process.argv.slice(2)
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') })
const browserExecutable = process.env.REMOTION_CHROME
const chromiumOptions = { gl: 'swangle' }
const browser = await openBrowser('chrome', { browserExecutable, chromiumOptions })
const comp = await selectComposition({ serveUrl, id: 'Promo', puppeteerInstance: browser, chromiumOptions })
for (const fr of frames) {
  const t = Date.now()
  await renderStill({ composition: comp, serveUrl, frame: Number(fr), output: path.join(out, `s${fr}.png`), puppeteerInstance: browser, chromiumOptions, scale: 0.5 })
  console.log('frame', fr, Date.now() - t, 'ms')
}
await browser.close({ silent: true })
