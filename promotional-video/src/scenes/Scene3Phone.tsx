import { Img } from 'remotion'
import { Caption, Hi } from '../components/Caption'
import { FloorShadow, Phone } from '../components/Devices'
import { shot } from '../components/Screen'
import { EASE_OUT, kf, prog, S3, S4 } from '../theme'

const SCREEN_W = 490
const K = SCREEN_W / 390
const HEADER = 57 // app header height (CSS px)
const NAV_TOP = 732 // bottom nav starts here in a 797 px tall app
const SWITCH = 592 // frame: dashboard → reports

/** The owner's phone: the app header and bottom nav stay put while the page scrolls, like the real app. */
function ScrollingPage({ tall, top, scroll }: { tall: string; top: string; scroll: number }) {
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: HEADER * K, height: (NAV_TOP - HEADER) * K, overflow: 'hidden' }}>
        <Img src={tall} style={{ position: 'absolute', left: 0, width: '100%', top: -(HEADER + scroll) * K }} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: HEADER * K, overflow: 'hidden' }}>
        <Img src={top} style={{ position: 'absolute', left: 0, top: 0, width: '100%' }} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: NAV_TOP * K, bottom: 0, overflow: 'hidden' }}>
        <Img src={top} style={{ position: 'absolute', left: 0, top: -NAV_TOP * K, width: '100%' }} />
      </div>
    </div>
  )
}

/** 0:13–0:22 — the owner dashboard and reports on the phone. */
export function Scene3Phone({ f }: { f: number }) {
  if (f < S3 - 10 || f > S4 + 30) return null
  const enter = prog(f, S3 - 4, S3 + 32, EASE_OUT)
  const exit = prog(f, S4 - 16, S4 + 6)
  const dashScroll = kf(f, [[S3 + 75, 0], [525, 470], [550, 470], [580, 800]])
  const repScroll = kf(f, [[SWITCH + 14, 0], [648, 330]])
  const rep = kf(f, [[SWITCH - 4, 0], [SWITCH + 4, 1]])
  const devW = SCREEN_W * 1.084
  return (
    <>
      <Caption f={f} from={S3 + 10} to={SWITCH - 4} title={<>Live on <Hi>your phone</Hi></>} sub="Revenue, orders and best sellers, updated live." />
      <Caption f={f} from={SWITCH + 2} to={S4 - 6} title={<>Reports for <Hi>every day</Hi></>} sub="Sales trend, busiest hours and payment mix." />
      <div
        style={{
          position: 'absolute',
          left: 540 - devW / 2,
          top: 520,
          transform: `translate(${(1 - enter) * 820}px, 0) scale(${(0.9 + enter * 0.1) * (1 - exit * 0.35)})`,
          transformOrigin: '50% 50%',
          opacity: 1 - exit,
        }}
      >
        <div style={{ position: 'absolute', left: -40, right: -40, top: SCREEN_W * 2.164 + 26, display: 'flex', justifyContent: 'center' }}>
          <FloorShadow width={devW + 40} />
        </div>
        <Phone width={SCREEN_W}>
          <ScrollingPage tall={shot('p02-dash-tall')} top={shot('p01-dash')} scroll={dashScroll} />
          {rep > 0 && (
            <div style={{ position: 'absolute', inset: 0, opacity: rep }}>
              <ScrollingPage tall={shot('p04-reports-tall')} top={shot('p03-reports')} scroll={repScroll} />
            </div>
          )}
        </Phone>
      </div>
    </>
  )
}
