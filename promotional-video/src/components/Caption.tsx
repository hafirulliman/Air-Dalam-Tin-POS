import { C, FONT, kf } from '../theme'

/**
 * Headline + one short line, set near the top inside the social-media safe area.
 * Each line slides up out of a mask.
 */
export function Caption({
  f,
  from,
  to,
  title,
  sub,
  top = 250,
}: {
  f: number
  from: number
  to: number
  title: React.ReactNode
  sub?: string
  top?: number
}) {
  if (f < from - 1 || f > to + 1) return null
  const line = (delay: number) => {
    const a = kf(f, [[from + delay, 0], [from + delay + 16, 1]])
    const b = kf(f, [[to - 12, 1], [to, 0]])
    return { y: (1 - a) * 100 - (1 - b) * 40, op: Math.min(a, b) }
  }
  const l1 = line(0)
  const l2 = line(5)
  const bar = kf(f, [[from + 4, 0], [from + 22, 1], [to - 12, 1], [to, 0]])
  return (
    <div style={{ position: 'absolute', top, left: 80, right: 80, textAlign: 'center', fontFamily: FONT }}>
      <div style={{ overflow: 'hidden', paddingBottom: 6 }}>
        <div
          style={{
            fontSize: 74,
            fontWeight: 800,
            letterSpacing: -2.2,
            lineHeight: 1.05,
            color: C.ink,
            transform: `translateY(${l1.y}%)`,
            opacity: l1.op,
          }}
        >
          {title}
        </div>
      </div>
      <div style={{ height: 6, width: 90 * bar, background: C.blue, borderRadius: 3, margin: '22px auto 22px' }} />
      {sub && (
        <div style={{ overflow: 'hidden' }}>
          <div
            style={{
              fontSize: 36,
              fontWeight: 500,
              lineHeight: 1.3,
              color: C.ink2,
              transform: `translateY(${l2.y}%)`,
              opacity: l2.op,
            }}
          >
            {sub}
          </div>
        </div>
      )}
    </div>
  )
}

/** Light-blue highlight for a word inside a headline. */
export function Hi({ children }: { children: React.ReactNode }) {
  return <span style={{ color: C.blueDeep }}>{children}</span>
}
