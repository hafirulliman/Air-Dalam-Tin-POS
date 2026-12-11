import { useState } from 'react'
import { cn } from '@/lib/cn'
import { formatPercent, formatRM } from '@/lib/format'

export interface DonutSlice {
  key: string
  label: string
  value: number
  /** CSS colour, e.g. var(--color-series-1) */
  color: string
  detail?: string
}

/**
 * Share-of-total donut with a legend. Segments are separated by a 2px gap,
 * and every slice is named in the legend with its % and amount, so colour is
 * never the only way to tell slices apart.
 */
export function DonutChart({
  slices,
  centerLabel,
  centerValue,
  size = 148,
  className,
}: {
  slices: DonutSlice[]
  centerLabel: string
  centerValue: string
  size?: number
  className?: string
}) {
  const [active, setActive] = useState<string | null>(null)
  const total = slices.reduce((s, x) => s + x.value, 0)
  const stroke = 16
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const gap = total > 0 && slices.filter((s) => s.value > 0).length > 1 ? 2 + stroke * 0.25 : 0
  const offsets = slices.reduce<number[]>((acc, _s, i) => [...acc, (acc[i - 1] ?? 0) + (i ? (slices[i - 1].value / (total || 1)) * c : 0)], [])
  const shown = active ? slices.find((s) => s.key === active) : null

  return (
    // Legend sits beside the ring only when the card itself is wide enough
    <div className={cn('@container', className)}>
    <div className="flex flex-col items-center gap-5 @sm:flex-row @sm:items-center">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img" aria-label={`${centerLabel}: ${slices.map((s) => `${s.label} ${total ? formatPercent(s.value / total) : '0%'}`).join(', ')}`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-raised)" strokeWidth={stroke} />
          {total > 0 &&
            slices.map((s, i) => {
              const offset = offsets[i]
              const len = (s.value / total) * c
              const dash = Math.max(0, len - gap)
              return (
                <circle
                  key={s.key}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={active === s.key ? stroke + 4 : stroke}
                  strokeDasharray={`${dash} ${c - dash}`}
                  strokeDashoffset={-offset - gap / 2}
                  strokeLinecap="butt"
                  className="cursor-pointer transition-[stroke-width,opacity] duration-150"
                  opacity={active && active !== s.key ? 0.45 : 1}
                  onPointerEnter={() => setActive(s.key)}
                  onPointerLeave={() => setActive(null)}
                  onPointerDown={() => setActive(s.key)}
                />
              )
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-medium tracking-wide text-subtle uppercase">{shown ? shown.label : centerLabel}</span>
          <span className="mt-0.5 text-sm font-bold text-text tabular">{shown ? formatRM(shown.value) : centerValue}</span>
          {shown && total > 0 && <span className="text-[11px] text-muted tabular">{formatPercent(shown.value / total)}</span>}
        </div>
      </div>

      <ul className="w-full min-w-0 flex-1 space-y-1">
        {slices.map((s) => (
          <li
            key={s.key}
            onPointerEnter={() => setActive(s.key)}
            onPointerLeave={() => setActive(null)}
            className={cn('flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors', active === s.key && 'bg-raised')}
          >
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm text-text">{s.label}</span>
              {s.detail && <span className="block text-[11px] text-subtle">{s.detail}</span>}
            </span>
            <span className="text-right">
              <span className="block text-sm font-semibold text-text tabular">{total ? formatPercent(s.value / total) : '0%'}</span>
              <span className="block text-[11px] text-muted tabular">{formatRM(s.value)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
    </div>
  )
}
