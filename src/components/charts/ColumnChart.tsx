import { useState } from 'react'
import { formatNumber, formatRM, formatRMCompact } from '@/lib/format'
import { niceMax, useElementWidth } from './useElementWidth'

export interface ColumnDatum {
  label: string
  value: number
  orders: number
}

const PAD = { top: 12, right: 6, bottom: 24, left: 44 }

/** Vertical bars (e.g. sales by hour). Single series, hover tooltip per bar. */
export function ColumnChart({ data, height = 220, ariaLabel }: { data: ColumnDatum[]; height?: number; ariaLabel: string }) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const innerW = Math.max(0, width - PAD.left - PAD.right)
  const innerH = height - PAD.top - PAD.bottom
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)))
  const n = Math.max(1, data.length)
  const band = innerW / n
  const barW = Math.max(4, Math.min(28, band - 4)) // ≥2px surface gap each side
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH
  const ticks = [0, 0.5, 1].map((t) => t * max)
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(innerW / 44))))
  const h = hover !== null ? data[hover] : null

  return (
    <div ref={ref} className="relative w-full select-none" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={ariaLabel} onPointerLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeDasharray={t === 0 ? undefined : '3 5'} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-subtle text-[10px] tabular">
                {formatRMCompact(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = PAD.left + band * i + band / 2
            const top = y(d.value)
            const hgt = Math.max(0, PAD.top + innerH - top)
            const r = Math.min(4, barW / 2, hgt)
            return (
              <g key={d.label} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)}>
                <rect x={cx - band / 2} y={PAD.top} width={band} height={innerH} fill="transparent" />
                {hgt > 0 && (
                  <path
                    d={`M${cx - barW / 2},${top + hgt}V${top + r}q0,-${r} ${r},-${r}H${cx + barW / 2 - r}q${r},0 ${r},${r}V${top + hgt}Z`}
                    fill="var(--color-series-1)"
                    opacity={hover === null || hover === i ? 1 : 0.45}
                    className="transition-opacity duration-150"
                  />
                )}
                {(i % labelEvery === 0) && (
                  <text x={cx} y={height - 6} textAnchor="middle" className="fill-subtle text-[10px]">
                    {d.label}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      )}
      {h && hover !== null && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-xl border border-line-strong bg-raised px-3 py-2 text-center shadow-pop"
          style={{ left: Math.min(Math.max(PAD.left + band * hover + band / 2, 64), width - 64), top: Math.max(0, y(h.value) - 62) }}
        >
          <div className="text-[13px] font-bold text-text tabular">{formatRM(h.value)}</div>
          <div className="text-[11px] text-muted">
            {h.label} · {formatNumber(h.orders)} orders
          </div>
        </div>
      )}
      <table className="sr-only">
        <caption>{ariaLabel}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <td>{d.label}</td>
              <td>{formatRM(d.value)}</td>
              <td>{d.orders} orders</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
