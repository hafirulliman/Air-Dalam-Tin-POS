import { Img, staticFile } from 'remotion'
import { kf } from '../theme'

export const shot = (name: string) => staticFile(`screenshots/${name}.png`)

/**
 * Real app screenshots shown one after another with a short cross-dissolve.
 * `at` is the frame where each one is fully shown.
 */
export function ScreenStack({ f, shots, fade = 6 }: { f: number; shots: { src: string; at: number }[]; fade?: number }) {
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      {shots.map((s, i) => {
        const next = shots[i + 1]
        const inOp = i === 0 ? 1 : kf(f, [[s.at - fade, 0], [s.at, 1]])
        const outOp = next ? kf(f, [[next.at, 1], [next.at + 2, 0]]) : 1
        const op = Math.min(inOp, outOp)
        if (op <= 0) return null
        return <Img key={s.src} src={s.src} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: op }} />
      })}
    </div>
  )
}

/** A finger tap: a soft ring that presses in and fades. x, y in app CSS pixels. */
export function Tap({ f, at, x, y, scale }: { f: number; at: number; x: number; y: number; scale: number }) {
  const t = f - at
  if (t < -8 || t > 16) return null
  const appear = kf(t, [[-8, 0], [0, 1], [10, 1], [16, 0]])
  const press = kf(t, [[-8, 1.25], [0, 0.85], [4, 1], [16, 1.6]])
  const ring = kf(t, [[0, 0], [14, 1]])
  const r = 34 * scale
  return (
    <div style={{ position: 'absolute', left: x * scale - r, top: y * scale - r, width: r * 2, height: r * 2, pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background: 'rgba(255,255,255,0.55)',
          border: `${3 * scale}px solid #8CCFF0`,
          transform: `scale(${press})`,
          opacity: appear,
          boxShadow: '0 4px 18px rgba(0,0,0,0.25)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          border: `${2 * scale}px solid #8CCFF0`,
          transform: `scale(${1 + ring * 1.2})`,
          opacity: (1 - ring) * 0.8,
        }}
      />
    </div>
  )
}
