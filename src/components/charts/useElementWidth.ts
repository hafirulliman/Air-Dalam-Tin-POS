import { useEffect, useRef, useState } from 'react'

/** Measures an element's width and keeps it updated on resize / rotation */
export function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(el.clientWidth)
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

/** Rounds a max value up to a tidy axis maximum (1, 2, 2.5, 5 × 10ⁿ) */
export function niceMax(value: number, ticks = 4): number {
  if (value <= 0) return ticks
  const raw = value / ticks
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag
  return step * ticks
}
