import { useMemo, useState } from 'react'
import { CalendarRange } from 'lucide-react'
import { ChipTabs } from '@/components/ui/Segmented'
import { RANGE_PRESETS, addDays, resolveRange, toDateInput, type DateRange, type RangePreset } from '@/lib/dates'

export function useRangeFilter(initial: RangePreset = 'today') {
  const [preset, setPreset] = useState<RangePreset>(initial)
  const [custom, setCustom] = useState(() => {
    const today = new Date()
    return { from: toDateInput(addDays(today, -6)), to: toDateInput(today) }
  })
  // Recomputed each render so "Today" rolls over at midnight
  const range = useMemo(() => resolveRange(preset, custom), [preset, custom])
  return { preset, setPreset, custom, setCustom, range }
}

export function DateRangeFilter({
  preset,
  setPreset,
  custom,
  setCustom,
  range,
}: ReturnType<typeof useRangeFilter> & { range: DateRange }) {
  const today = toDateInput(new Date())
  return (
    <div className="space-y-3">
      <ChipTabs
        ariaLabel="Date range"
        size="sm"
        value={preset}
        onChange={setPreset}
        options={RANGE_PRESETS.map((p) => ({
          value: p.id,
          label: p.label,
          icon: p.id === 'custom' ? <CalendarRange /> : undefined,
        }))}
      />
      {preset === 'custom' && (
        <div className="flex animate-fade-in flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-2 text-xs text-muted">
            From
            <input
              type="date"
              max={today}
              value={custom.from}
              onChange={(e) => setCustom({ ...custom, from: e.target.value })}
              className="h-9 rounded-lg border border-line bg-panel px-2.5 text-sm text-text [color-scheme:dark] focus:border-brand focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-muted">
            To
            <input
              type="date"
              max={today}
              value={custom.to}
              onChange={(e) => setCustom({ ...custom, to: e.target.value })}
              className="h-9 rounded-lg border border-line bg-panel px-2.5 text-sm text-text [color-scheme:dark] focus:border-brand focus:outline-none"
            />
          </label>
          <span className="text-xs text-subtle">{range.label}</span>
        </div>
      )}
    </div>
  )
}
