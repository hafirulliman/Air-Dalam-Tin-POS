import { useEffect, useState } from 'react'
import { continueRender, delayRender, staticFile } from 'remotion'

export const UI = [
  'tab-start', 'tab-pos', 'tab-milky', 'tab-drink1', 'tab-yakult', 'tab-drink2', 'tab-pay', 'tab-cash30',
  'tab-complete', 'tab-neworder', 'tab-dash', 'tab-month',
  'ph-start', 'ph-week', 'ph-sales',
] as const
export type UiName = (typeof UI)[number]

const files: Record<string, string> = {
  ...Object.fromEntries(UI.map((n) => [n, staticFile(`ui/${n}.png`)])),
  receipt: staticFile('ui/receipt.png'),
  icon: staticFile('brand/icon-512.png'),
}
export type Images = Record<string, HTMLImageElement>

let cache: Promise<Images> | null = null
function loadAll(): Promise<Images> {
  if (!cache) {
    cache = Promise.all(
      Object.entries(files).map(
        ([k, src]) =>
          new Promise<[string, HTMLImageElement]>((res, rej) => {
            const im = new Image()
            im.onload = () => res([k, im])
            im.onerror = () => rej(new Error('Could not load ' + src))
            im.src = src
          }),
      ),
    )
      .then(async (list) => {
        await document.fonts.load('600 20px "Inter Variable"')
        await document.fonts.load('800 20px "Inter Variable"')
        return Object.fromEntries(list)
      })
  }
  return cache
}

/** All pictures the film needs, loaded before the first frame is taken. */
export function useImages(): Images | null {
  const [imgs, setImgs] = useState<Images | null>(null)
  const [handle] = useState(() => delayRender('Loading screen images'))
  useEffect(() => {
    loadAll().then((m) => {
      setImgs(m)
      continueRender(handle)
    })
  }, [handle])
  return imgs
}
