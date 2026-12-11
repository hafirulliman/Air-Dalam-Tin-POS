import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// Teach tailwind-merge about our custom design tokens so that, e.g.,
// `text-sm` and `text-muted` are not treated as conflicting classes.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      color: [
        'canvas', 'panel', 'card', 'raised', 'hover', 'line', 'line-strong',
        'text', 'muted', 'subtle',
        'brand', 'brand-hover', 'brand-ink',
        'success', 'success-ink', 'warning', 'warning-ink', 'danger', 'danger-ink', 'violet', 'violet-ink',
        'series-1', 'series-2', 'series-3',
      ],
      radius: ['card'],
      shadow: ['card', 'pop'],
    },
  },
})

/** Joins class names; later classes win when two Tailwind classes conflict. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
