import { Caption, Hi } from '../components/Caption'
import { FloorShadow, Tablet } from '../components/Devices'
import { ScreenStack, shot, Tap } from '../components/Screen'
import taps from '../../public/screenshots/taps.json'
import { EASE_OUT, kf, prog, S2, S3 } from '../theme'

const SCREEN_W = 720
const K = SCREEN_W / 800 // app CSS px → video px

// Frames (absolute) of each tap; the next screenshot shows 4–6 frames later.
const T = { tap1: 172, tap2: 192, tap3: 208, tapBar: 240, tapPay: 282, tapSplit: 306, tapComplete: 346 }

/** 0:04–0:13 — a real sale on the cashier tablet: tap drinks, open the order, pay by Split. */
export function Scene2Tablet({ f }: { f: number }) {
  if (f < S2 - 20 || f > S3 + 40) return null
  const enter = prog(f, S2 - 12, S2 + 30, EASE_OUT)
  const exit = prog(f, S3 - 6, S3 + 30)
  // Subtle zoom inside the screen to the part that matters, [frame, scale, focusX, focusY] in app px.
  const z = (i: number) =>
    kf(f, [
      [146, [1, 400, 640][i]],
      [166, [1.4, 560, 760][i]],
      [222, [1.4, 560, 760][i]],
      [236, [1, 400, 640][i]],
      [252, [1.35, 400, 860][i]],
      [276, [1.35, 400, 860][i]],
      [290, [1.1, 400, 640][i]],
      [312, [1.45, 420, 560][i]],
      [338, [1.45, 420, 700][i]],
      [352, [1.1, 400, 640][i]],
      [364, [1.4, 400, 560][i]],
    ])
  const zs = z(0)
  const fx = z(1)
  const fy = z(2)
  const devW = SCREEN_W * 1.076
  return (
    <>
      <Caption f={f} from={S2 + 8} to={286} title={<>Sell in <Hi>seconds</Hi></>} sub="Tap a drink. It goes straight into the order." />
      <Caption f={f} from={292} to={S3 + 4} title={<>Cash, QR Pay <Hi>or Split</Hi></>} sub="One bill, part cash and part QR." />
      <div
        style={{
          position: 'absolute',
          left: 540 - devW / 2,
          top: 500,
          transform: `translate(${-exit * 760}px, ${(1 - enter) * 1100}px) scale(${(0.94 + enter * 0.06) * (1 - exit * 0.25)})`,
          opacity: 1 - prog(f, S3 - 6, S3 + 18),
        }}
      >
        <div style={{ position: 'absolute', left: -60, right: -60, top: SCREEN_W * 1.6 + 30, display: 'flex', justifyContent: 'center' }}>
          <FloorShadow width={devW + 80} />
        </div>
        <Tablet width={SCREEN_W}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transformOrigin: `${fx * K}px ${fy * K}px`,
              transform: `scale(${zs})`,
            }}
          >
            <ScreenStack
              f={f}
              shots={[
                { src: shot('t01-pos'), at: S2 },
                { src: shot('t02-pos-1'), at: T.tap1 + 4 },
                { src: shot('t03-pos-3'), at: T.tap3 + 4 },
                { src: shot('t04-cart'), at: T.tapBar + 6 },
                { src: shot('t05-checkout'), at: T.tapPay + 6 },
                { src: shot('t06-split'), at: T.tapSplit + 6 },
                { src: shot('t07-done'), at: T.tapComplete + 6 },
              ]}
            />
            {(Object.keys(T) as (keyof typeof T)[]).map((k) => {
              const b = (taps as Record<string, { x: number; y: number }>)[k]
              return b ? <Tap key={k} f={f} at={T[k]} x={b.x} y={b.y} scale={K} /> : null
            })}
          </div>
        </Tablet>
      </div>
    </>
  )
}
