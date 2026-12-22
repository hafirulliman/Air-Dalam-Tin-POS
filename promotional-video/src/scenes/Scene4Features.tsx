import { Img } from 'remotion'
import { Caption, Hi } from '../components/Caption'
import { shot } from '../components/Screen'
import { C, EASE_OUT, kf, prog, S4, S5 } from '../theme'

type Crop = { x: number; y: number; w: number; h: number } // app CSS px of an 800 x 1280 screenshot

const FEATURES: { src: string; crop: Crop; scale: number; title: React.ReactNode; sub: string; print?: boolean }[] = [
  {
    src: 'f01-receipt',
    crop: { x: 262, y: 404, w: 276, h: 620 },
    scale: 1.45,
    title: <>Bluetooth <Hi>receipts</Hi></>,
    sub: 'Prints on a 58 mm Bluetooth printer.',
    print: true,
  },
  {
    src: 'f02-close-shift',
    crop: { x: 144, y: 306, w: 512, h: 664 },
    scale: 1.5,
    title: <>Open and <Hi>close shifts</Hi></>,
    sub: 'Know the cash that should be in the drawer.',
  },
  {
    src: 'f05-offline-done',
    crop: { x: 144, y: 368, w: 512, h: 546 },
    scale: 1.5,
    title: <>Keeps selling <Hi>offline</Hi></>,
    sub: 'Sales upload when the internet returns.',
  },
]
const LEN = 100

/** 0:22–0:32 — three real features, one at a time. */
export function Scene4Features({ f }: { f: number }) {
  if (f < S4 - 20 || f > S5 + 30) return null
  const start = S4 + 10
  return (
    <>
      {FEATURES.map((ft, i) => {
        const a = start + i * LEN
        const b = i === FEATURES.length - 1 ? S5 + 6 : a + LEN
        return <Caption key={i} f={f} from={a + 4} to={b - 2} title={ft.title} sub={ft.sub} />
      })}
      {FEATURES.map((ft, i) => {
        const a = start + i * LEN
        const b = i === FEATURES.length - 1 ? S5 + 10 : a + LEN
        if (f < a - 20 || f > b + 20) return null
        const inP = prog(f, a - 14, a + 16, EASE_OUT)
        const outP = i === FEATURES.length - 1 ? prog(f, S5 - 8, S5 + 20) : prog(f, b - 8, b + 14)
        const w = ft.crop.w * ft.scale
        const h = ft.crop.h * ft.scale
        const s = ft.scale
        // the receipt "prints": it slides down out of a slot
        const printed = ft.print ? kf(f, [[a + 2, 0.06], [a + 50, 1]], EASE_OUT) : 1
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: 540 - w / 2,
              top: 1110 - h / 2,
              width: w,
              height: h,
              transform: `translateX(${(1 - inP) * 380 - outP * 380}px) scale(${1 - outP * 0.06})`,
              opacity: Math.min(inP, 1 - outP),
            }}
          >
            {ft.print && (
              <div
                style={{
                  position: 'absolute',
                  left: -40,
                  right: -40,
                  top: -26,
                  height: 26,
                  borderRadius: 13,
                  background: 'linear-gradient(180deg, #3a3f46, #1d2025)',
                  boxShadow: '0 10px 24px rgba(20,30,45,0.25)',
                  zIndex: 2,
                }}
              />
            )}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: ft.print ? 6 : 34,
                overflow: 'hidden',
                boxShadow: '0 30px 70px rgba(30,45,65,0.22), 0 6px 18px rgba(30,45,65,0.12)',
                clipPath: ft.print ? `inset(0 0 ${(1 - printed) * 100}% 0)` : undefined,
              }}
            >
              <div style={{ position: 'absolute', inset: 0 }}>
                <Img
                  src={shot(ft.src)}
                  style={{ position: 'absolute', width: 800 * s, height: 1280 * s, left: -ft.crop.x * s, top: -ft.crop.y * s }}
                />
              </div>
            </div>
          </div>
        )
      })}
      {/* progress dots */}
      <div style={{ position: 'absolute', top: 1665, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 14, opacity: kf(f, [[S4, 0], [S4 + 16, 1], [S5 - 8, 1], [S5 + 6, 0]]) }}>
        {FEATURES.map((_, i) => {
          const on = kf(f, [[start + i * LEN - 10, 0], [start + i * LEN + 6, 1], [start + (i + 1) * LEN - 6, 1], [start + (i + 1) * LEN + 6, 0]])
          return <div key={i} style={{ height: 12, width: 12 + on * 28, borderRadius: 6, background: on > 0.5 ? C.blue : '#D5DBE2' }} />
        })}
      </div>
    </>
  )
}
