import { Mascot, Wordmark } from '../components/Brand'
import { C, EASE_OUT, kf, prog, S2 } from '../theme'

/** 0:00–0:04 — the mascot and the wordmark appear, then lift away for the tablet. */
export function Scene1Brand({ f }: { f: number }) {
  if (f > S2 + 20) return null
  const enter = prog(f, 0, 28, EASE_OUT)
  const ring = prog(f, 6, 46, EASE_OUT)
  const word = prog(f, 22, 52)
  const sub = prog(f, 38, 64, EASE_OUT)
  const leave = prog(f, S2 - 16, S2 + 18)
  const R = 330
  const circ = 2 * Math.PI * R
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        transform: `translateY(${-leave * 520}px) scale(${1 - leave * 0.45})`,
        opacity: 1 - leave,
      }}
    >
      {/* light-blue disc + ring behind the mascot */}
      <div
        style={{
          position: 'absolute',
          left: 540 - R,
          top: 770 - R,
          width: R * 2,
          height: R * 2,
          borderRadius: '50%',
          background: `radial-gradient(closest-side, rgba(140,207,240,0.30), rgba(140,207,240,0.08) 80%, rgba(140,207,240,0))`,
          transform: `scale(${0.6 + ring * 0.4})`,
          opacity: ring,
        }}
      />
      <svg style={{ position: 'absolute', left: 540 - R - 4, top: 770 - R - 4 }} width={R * 2 + 8} height={R * 2 + 8}>
        <circle
          cx={R + 4}
          cy={R + 4}
          r={R}
          fill="none"
          stroke={C.blue}
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={`${circ * ring} ${circ}`}
          transform={`rotate(-90 ${R + 4} ${R + 4})`}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 770 - 270,
          display: 'flex',
          justifyContent: 'center',
          opacity: enter,
          transform: `translateY(${(1 - enter) * 50}px) scale(${0.9 + enter * 0.1})`,
        }}
      >
        <Mascot height={540} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1170 }}>
        <Wordmark size={112} reveal={word} sub={sub} />
      </div>
      {/* small accent line */}
      <div
        style={{
          position: 'absolute',
          left: 540 - 60,
          top: 1400,
          width: 120 * kf(f, [[50, 0], [74, 1]]),
          height: 6,
          borderRadius: 3,
          background: C.blue,
        }}
      />
    </div>
  )
}
