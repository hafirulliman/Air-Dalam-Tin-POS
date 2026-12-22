import { Img } from 'remotion'
import { Mascot, Wordmark } from '../components/Brand'
import { FloorShadow, Phone, Tablet } from '../components/Devices'
import { shot } from '../components/Screen'
import { C, EASE_OUT, FONT, kf, prog, S5, TOTAL } from '../theme'

const TAB_W = 440
const PHONE_W = 252
const FLOOR = 1600 // y where both devices stand

/** 0:32–0:40 — phone left, tablet right, logo and tagline above; hold. */
export function Scene5Final({ f }: { f: number }) {
  if (f < S5 - 10) return null
  const tab = prog(f, S5 + 6, S5 + 50, EASE_OUT)
  const ph = prog(f, S5 + 14, S5 + 58, EASE_OUT)
  const logo = prog(f, S5 + 30, S5 + 62, EASE_OUT)
  const word = prog(f, S5 + 46, S5 + 76)
  const sub = prog(f, S5 + 60, S5 + 86, EASE_OUT)
  const tag = prog(f, S5 + 72, S5 + 100, EASE_OUT)
  const push = kf(f, [[S5 + 40, 1], [TOTAL, 1.03]])
  const tabDevW = TAB_W * 1.076
  const tabDevH = TAB_W * 1.6 + TAB_W * 0.076
  const phDevW = PHONE_W * 1.084
  const phDevH = PHONE_W * 2.164 + PHONE_W * 0.084
  const gap = 46
  const left = 540 - (phDevW + gap + tabDevW) / 2
  return (
    <div style={{ position: 'absolute', inset: 0, transform: `scale(${push})`, transformOrigin: '50% 60%' }}>
      {/* logo */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 200, display: 'flex', justifyContent: 'center' }}>
        <div
          style={{
            position: 'absolute',
            top: 40,
            width: 300,
            height: 300,
            borderRadius: '50%',
            background: 'radial-gradient(closest-side, rgba(140,207,240,0.35), rgba(140,207,240,0))',
            transform: `scale(${0.6 + logo * 0.5})`,
            opacity: logo,
          }}
        />
        <div style={{ opacity: logo, transform: `translateY(${(1 - logo) * 30}px) scale(${0.92 + logo * 0.08})` }}>
          <Mascot height={300} />
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 538 }}>
        <Wordmark size={84} reveal={word} sub={sub} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 712,
          textAlign: 'center',
          fontFamily: FONT,
          fontSize: 38,
          fontWeight: 600,
          letterSpacing: -0.5,
          color: C.ink,
          opacity: tag,
          transform: `translateY(${(1 - tag) * 24}px)`,
        }}
      >
        Sell on a tablet. <span style={{ color: C.blueDeep }}>Track on your phone.</span>
      </div>

      {/* devices */}
      <div style={{ position: 'absolute', left: left - 20, top: FLOOR - 18, opacity: ph }}>
        <FloorShadow width={phDevW + 40} />
      </div>
      <div style={{ position: 'absolute', left: left + phDevW + gap - 30, top: FLOOR - 22, opacity: tab }}>
        <FloorShadow width={tabDevW + 60} />
      </div>
      <div style={{ position: 'absolute', left, top: FLOOR - phDevH, transform: `translateX(${-(1 - ph) * 520}px)`, opacity: ph, zIndex: 2 }}>
        <Phone width={PHONE_W}>
          <Img src={shot('p01-dash')} style={{ width: '100%', height: '100%' }} />
        </Phone>
      </div>
      <div style={{ position: 'absolute', left: left + phDevW + gap, top: FLOOR - tabDevH, transform: `translateX(${(1 - tab) * 620}px)`, opacity: tab }}>
        <Tablet width={TAB_W}>
          <Img src={shot('t03-pos-3')} style={{ width: '100%', height: '100%' }} />
        </Tablet>
      </div>
    </div>
  )
}
