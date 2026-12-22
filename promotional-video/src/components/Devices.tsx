import type { CSSProperties, ReactNode } from 'react'

/**
 * Plain, realistic device frames drawn in CSS. The screen content is passed in
 * as children and always fills the screen area exactly.
 */

// Android tablet, portrait, 16:10 (the app screenshots are 800 x 1280).
export const TABLET_RATIO = 1280 / 800
// iPhone: 390 x 844 screen = 47 status bar + 797 app (screenshots are 390 x 797).
export const PHONE_RATIO = 844 / 390
export const PHONE_STATUS = 47 / 390

export function Tablet({ width, children, style }: { width: number; children: ReactNode; style?: CSSProperties }) {
  const bezel = width * 0.038
  const w = width + bezel * 2
  const h = width * TABLET_RATIO + bezel * 2
  return (
    <div
      style={{
        position: 'relative',
        width: w,
        height: h,
        borderRadius: width * 0.075,
        background: 'linear-gradient(145deg, #2b2f35, #121417 60%, #24272c)',
        boxShadow: `inset 0 0 0 ${width * 0.004}px #4a4f57, 0 0 0 ${width * 0.0035}px #c9ced5`,
        ...style,
      }}
    >
      {/* front camera */}
      <div
        style={{
          position: 'absolute',
          top: bezel * 0.42,
          left: '50%',
          width: bezel * 0.22,
          height: bezel * 0.22,
          marginLeft: -bezel * 0.11,
          borderRadius: '50%',
          background: '#0a0c0f',
          boxShadow: 'inset 0 0 0 1px #2b3038',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: bezel,
          borderRadius: width * 0.04,
          overflow: 'hidden',
          background: '#07090f',
        }}
      >
        {children}
      </div>
    </div>
  )
}

export function Phone({ width, children, style }: { width: number; children: ReactNode; style?: CSSProperties }) {
  const bezel = width * 0.042
  const w = width + bezel * 2
  const h = width * PHONE_RATIO + bezel * 2
  const s = width / 390 // css-pixel scale
  return (
    <div
      style={{
        position: 'relative',
        width: w,
        height: h,
        borderRadius: 62 * s,
        background: 'linear-gradient(145deg, #34383e, #101215 55%, #2a2d32)',
        boxShadow: `inset 0 0 0 ${2.2 * s}px #545a63, 0 0 0 ${1.6 * s}px #c4c9d0`,
        ...style,
      }}
    >
      {/* side buttons */}
      <div style={{ position: 'absolute', left: -3 * s, top: 170 * s, width: 3 * s, height: 60 * s, borderRadius: 2, background: '#9aa0a8' }} />
      <div style={{ position: 'absolute', left: -3 * s, top: 245 * s, width: 3 * s, height: 60 * s, borderRadius: 2, background: '#9aa0a8' }} />
      <div style={{ position: 'absolute', right: -3 * s, top: 200 * s, width: 3 * s, height: 95 * s, borderRadius: 2, background: '#9aa0a8' }} />
      <div style={{ position: 'absolute', inset: bezel, borderRadius: 50 * s, overflow: 'hidden', background: '#000' }}>
        {/* status bar (the app uses a black status bar on iPhone) */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 47 * s, background: '#000', color: '#fff' }}>
          <div style={{ position: 'absolute', left: 50 * s, top: 15 * s, fontSize: 16 * s, fontWeight: 600, letterSpacing: -0.2 * s }}>9:20</div>
          <StatusIcons s={s} />
          <div
            style={{
              position: 'absolute',
              top: 11 * s,
              left: '50%',
              width: 122 * s,
              height: 35 * s,
              marginLeft: -61 * s,
              borderRadius: 20 * s,
              background: '#000',
            }}
          />
        </div>
        <div style={{ position: 'absolute', top: 47 * s, left: 0, width: width, height: 797 * s, overflow: 'hidden' }}>{children}</div>
        {/* home indicator */}
        <div
          style={{
            position: 'absolute',
            bottom: 8 * s,
            left: '50%',
            width: 134 * s,
            height: 5 * s,
            marginLeft: -67 * s,
            borderRadius: 3 * s,
            background: 'rgba(255,255,255,0.75)',
          }}
        />
      </div>
    </div>
  )
}

function StatusIcons({ s }: { s: number }) {
  return (
    <svg
      style={{ position: 'absolute', right: 26 * s, top: 17 * s }}
      width={74 * s}
      height={13 * s}
      viewBox="0 0 74 13"
      fill="#fff"
    >
      {/* signal */}
      <rect x="0" y="8" width="3" height="4" rx="1" />
      <rect x="4.5" y="6" width="3" height="6" rx="1" />
      <rect x="9" y="3.5" width="3" height="8.5" rx="1" />
      <rect x="13.5" y="1" width="3" height="11" rx="1" />
      {/* wifi */}
      <path d="M30 3.2c3 0 5.6 1.1 7.6 3l-1.4 1.5A8.6 8.6 0 0 0 30 5.3a8.6 8.6 0 0 0-6.2 2.4l-1.4-1.5c2-1.9 4.6-3 7.6-3Zm0 3.4c1.9 0 3.6.7 4.9 1.9l-1.5 1.5A5 5 0 0 0 30 8.7a5 5 0 0 0-3.4 1.3l-1.5-1.5A7.1 7.1 0 0 1 30 6.6Zm0 3.5c.9 0 1.6.3 2.2.8L30 13l-2.2-2.1c.6-.5 1.3-.8 2.2-.8Z" />
      {/* battery */}
      <rect x="45" y="1" width="24" height="11" rx="3.2" fill="none" stroke="#fff" strokeOpacity="0.45" />
      <rect x="47" y="3" width="17" height="7" rx="1.8" />
      <rect x="70.2" y="4.3" width="1.6" height="4.4" rx="0.8" fillOpacity="0.45" />
    </svg>
  )
}

/** Soft studio shadow on the floor under a device. */
export function FloorShadow({ width, opacity = 1 }: { width: number; opacity?: number }) {
  return (
    <div
      style={{
        width,
        height: width * 0.09,
        borderRadius: '50%',
        background: 'radial-gradient(closest-side, rgba(30,40,55,0.30), rgba(30,40,55,0.10) 60%, rgba(30,40,55,0) 100%)',
        filter: 'blur(6px)',
        opacity,
      }}
    />
  )
}
