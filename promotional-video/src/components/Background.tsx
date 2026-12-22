import { C, kf } from '../theme'

/** White-to-light-grey studio backdrop with two very soft light-blue glows that drift slowly. */
export function Background({ f }: { f: number }) {
  const drift = f / 1200
  return (
    <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, ${C.white} 0%, ${C.white} 35%, ${C.grey} 100%)` }}>
      <Glow x={-180 + drift * 120} y={-160 + drift * 60} size={760} op={0.28} />
      <Glow x={620 - drift * 160} y={1380 - drift * 90} size={820} op={kf(f, [[0, 0.12], [960, 0.18], [1100, 0.3]])} />
      {/* studio floor */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 520,
          background: 'linear-gradient(180deg, rgba(242,244,246,0) 0%, rgba(232,236,240,0.9) 100%)',
        }}
      />
    </div>
  )
}

function Glow({ x, y, size, op }: { x: number; y: number; size: number; op: number }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: size,
        height: size,
        borderRadius: '50%',
        background: `radial-gradient(closest-side, rgba(140,207,240,${op}), rgba(140,207,240,0))`,
      }}
    />
  )
}
