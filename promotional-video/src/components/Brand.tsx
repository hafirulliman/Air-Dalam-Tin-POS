import { Img, staticFile } from 'remotion'
import { C, FONT } from '../theme'

/** The original Air Dalam Tin mascot logo, never stretched: sized by height only. */
export function Mascot({ height, style }: { height: number; style?: React.CSSProperties }) {
  return <Img src={staticFile('brand/mascot.webp')} style={{ height, width: 'auto', display: 'block', ...style }} />
}

/** The app's wordmark: "Air Dalam Tin" + "POINT OF SALE", as the app sets it. */
export function Wordmark({ size, reveal = 1, sub = 1 }: { size: number; reveal?: number; sub?: number }) {
  return (
    <div style={{ fontFamily: FONT, textAlign: 'center', lineHeight: 1 }}>
      <div
        style={{
          fontSize: size,
          fontWeight: 800,
          fontStyle: 'italic',
          letterSpacing: -0.02 * size,
          color: C.ink,
          whiteSpace: 'nowrap',
        }}
      >
        <span style={{ display: 'inline-block', padding: '0 0.08em', clipPath: `inset(-20% ${(1 - reveal) * 100}% -20% 0)` }}>
          Air Dalam <span style={{ color: C.blueDeep }}>Tin</span>
        </span>
      </div>
      <div
        style={{
          marginTop: size * 0.32,
          fontSize: size * 0.24,
          fontWeight: 600,
          letterSpacing: `${0.18 + (1 - sub) * 0.25}em`,
          color: C.ink2,
          opacity: sub,
          paddingLeft: '0.18em',
        }}
      >
        POINT OF SALE
      </div>
    </div>
  )
}
