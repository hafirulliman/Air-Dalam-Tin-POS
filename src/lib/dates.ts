/**
 * Date-range helpers for the Today / Yesterday / This week / This month /
 * Custom filters. Weeks start on Monday (Malaysian convention).
 */

export type RangePreset = 'today' | 'yesterday' | 'week' | 'month' | 'custom'

export interface DateRange {
  start: Date
  /** Exclusive end */
  end: Date
  preset: RangePreset
  label: string
  /** How the trend chart groups this range */
  bucket: 'hour' | 'day'
}

export const RANGE_PRESETS: { id: RangePreset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'custom', label: 'Custom' },
]

export function startOfDay(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

export function startOfWeek(d: Date): Date {
  const x = startOfDay(d)
  const day = (x.getDay() + 6) % 7 // Monday = 0
  return addDays(x, -day)
}

export function startOfMonth(d: Date): Date {
  const x = startOfDay(d)
  x.setDate(1)
  return x
}

/** "2026-12-11" for <input type="date"> */
export function toDateInput(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function fromDateInput(value: string): Date | null {
  const [y, m, d] = value.split('-').map(Number)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d)
}

export function sameDay(a: Date, b: Date): boolean {
  return startOfDay(a).getTime() === startOfDay(b).getTime()
}

export function resolveRange(
  preset: RangePreset,
  custom?: { from: string; to: string },
  now = new Date(),
): DateRange {
  const today = startOfDay(now)
  switch (preset) {
    case 'today':
      return { start: today, end: addDays(today, 1), preset, label: 'Today', bucket: 'hour' }
    case 'yesterday':
      return { start: addDays(today, -1), end: today, preset, label: 'Yesterday', bucket: 'hour' }
    case 'week':
      return { start: startOfWeek(now), end: addDays(today, 1), preset, label: 'This week', bucket: 'day' }
    case 'month':
      return { start: startOfMonth(now), end: addDays(today, 1), preset, label: 'This month', bucket: 'day' }
    case 'custom': {
      const from = (custom && fromDateInput(custom.from)) || addDays(today, -6)
      const toRaw = (custom && fromDateInput(custom.to)) || today
      const [a, b] = from <= toRaw ? [from, toRaw] : [toRaw, from]
      const end = addDays(b, 1)
      const days = Math.round((end.getTime() - a.getTime()) / 86400000)
      const fmt = (d: Date) => d.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' })
      return {
        start: a,
        end,
        preset,
        label: days === 1 ? fmt(a) : `${fmt(a)} – ${fmt(b)}`,
        bucket: days === 1 ? 'hour' : 'day',
      }
    }
  }
}

/** The equally long period right before `range`, for "+12% vs previous" deltas */
export function previousRange(range: DateRange, now = new Date()): DateRange {
  // Only compare the part of the range that has already happened, so
  // "today so far" is compared with "yesterday up to the same time".
  const effectiveEnd = new Date(Math.min(range.end.getTime(), Math.max(now.getTime(), range.start.getTime())))
  let shift: (d: Date) => Date
  if (range.preset === 'week') {
    shift = (d) => addDays(d, -7)
  } else if (range.preset === 'month') {
    shift = (d) => {
      const x = new Date(d)
      x.setMonth(x.getMonth() - 1)
      return x
    }
  } else {
    const len = range.end.getTime() - range.start.getTime()
    shift = (d) => new Date(d.getTime() - len)
  }
  return { ...range, start: shift(range.start), end: shift(effectiveEnd), label: 'previous period' }
}
