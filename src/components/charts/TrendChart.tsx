import { useId, useState } from 'react'
import { formatNumber, formatRM, formatRMCompact } from '@/lib/format'
import { niceMax, useElementWidth } from './useElementWidth'

export interface TrendDatum {
  label: string
  value: number
  orders: number
}

const PAD = { top: 14, right: 10, bottom: 26, left: 48 }

/**
 * Revenue-over-time area chart (one series, so no legend).
 * Hover / touch shows a crosshair and tooltip for the nearest point.
 */
export function TrendChart({ data, height = 230, ariaLabel }: { data: TrendDatum[]; height?: number; ariaLabel: string }) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const gid = `trend${useId().replace(/[^a-zA-Z0-9]/g, '')}`

  const innerW = Math.max(0, width - PAD.left - PAD.right)
  const innerH = height - PAD.top - PAD.bottom
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)))
  const n = data.length
  const x = (i: number) => PAD.left + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW)
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max)
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(innerW / 64))))
  const allZero = data.every((d) => d.value === 0)

  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join('')
  const area = n ? `${line}L${x(n - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z` : ''

  const onMove = (clientX: number, rectLeft: number) => {
    if (!n) return
    const px = clientX - rectLeft - PAD.left
    const i = n <= 1 ? 0 : Math.round((px / innerW) * (n - 1))
    setHover(Math.max(0, Math.min(n - 1, i)))
  }

  const h = hover !== null ? data[hover] : null
  const tipLeft = hover !== null ? Math.min(Math.max(x(hover), 70), width - 70) : 0

  return (
    <div ref={ref} className="relative w-full select-none" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={ariaLabel} className="overflow-visible">
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--color-series-1)" stopOpacity="0.28" />
              <stop offset="1" stopColor="var(--color-series-1)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* recessive grid + y labels */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeDasharray={t === 0 ? undefined : '3 5'} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-subtle text-[10px] tabular">
                {formatRMCompact(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) =>
            i % labelEvery === 0 || (i === n - 1 && n > 1 && (n - 1) % labelEvery > labelEvery / 2) ? (
              <text key={d.label + i} x={x(i)} y={height - 6} textAnchor="middle" className="fill-subtle text-[10px]">
                {d.label}
              </text>
            ) : null,
          )}
          {n > 0 && <path d={area} fill={`url(#${gid})`} />}
          {n > 1 && <path d={line} fill="none" stroke="var(--color-series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
          {n === 1 && <circle cx={x(0)} cy={y(data[0].value)} r={4} fill="var(--color-series-1)" />}
          {h && hover !== null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} stroke="var(--color-muted)" strokeOpacity={0.5} strokeDasharray="3 3" />
              <circle cx={x(hover)} cy={y(h.value)} r={5} fill="var(--color-series-1)" stroke="var(--color-card)" strokeWidth={2} />
            </g>
          )}
          {/* generous hit area */}
          <rect
            x={PAD.left - 10}
            y={0}
            width={innerW + 20}
            height={height}
            fill="transparent"
            onPointerMove={(e) => onMove(e.clientX, e.currentTarget.ownerSVGElement!.getBoundingClientRect().left)}
            onPointerDown={(e) => onMove(e.clientX, e.currentTarget.ownerSVGElement!.getBoundingClientRect().left)}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
      )}
      {allZero && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-6 text-xs text-subtle">
          No sales in this period yet
        </div>
      )}
      {h && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-xl border border-line-strong bg-raised px-3 py-2 text-center shadow-pop"
          style={{ left: tipLeft, top: Math.max(0, y(h.value) - 64) }}
        >
          <div className="text-[13px] font-bold text-text tabular">{formatRM(h.value)}</div>
          <div className="text-[11px] text-muted">
            {h.label} · {formatNumber(h.orders)} orders
          </div>
        </div>
      )}
      {/* Screen-reader table view */}
      <table className="sr-only">
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            <th>Period</th>
            <th>Revenue</th>
            <th>Orders</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d, i) => (
            <tr key={i}>
              <td>{d.label}</td>
              <td>{formatRM(d.value)}</td>
              <td>{d.orders}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Tiny axis-free line for hero cards */
export function Sparkline({ values, height = 56 }: { values: number[]; height?: number }) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const gid = `spark${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const n = values.length
  const max = Math.max(1, ...values)
  const x = (i: number) => (n <= 1 ? width / 2 : (i / (n - 1)) * (width - 4) + 2)
  const y = (v: number) => height - 3 - (v / max) * (height - 8)
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
  return (
    <div ref={ref} style={{ height }} aria-hidden>
      {width > 0 && n > 1 && (
        <svg width={width} height={height}>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--color-success)" stopOpacity="0.3" />
              <stop offset="1" stopColor="var(--color-success)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${line}L${x(n - 1)},${height}L${x(0)},${height}Z`} fill={`url(#${gid})`} />
          <path d={line} fill="none" stroke="var(--color-success)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={x(n - 1)} cy={y(values[n - 1])} r={3.5} fill="var(--color-success)" stroke="var(--color-card)" strokeWidth={2} />
        </svg>
      )}
    </div>
  )
}
