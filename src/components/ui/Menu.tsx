import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { MoreVertical } from 'lucide-react'
import { cn } from '@/lib/cn'
import { IconButton } from './Button'

export interface MenuItem {
  label: string
  description?: string
  icon?: ReactNode
  onSelect: () => void
  disabled?: boolean
}

/** "⋮" button that opens a small list of actions below it, aligned right */
export function Menu({ label, items, className }: { label: string; items: MenuItem[]; className?: string }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    // Focus the first action so keyboard users land inside the menu
    root.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus()
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className={cn('relative', className)}>
      <IconButton label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <MoreVertical className="size-5" />
      </IconButton>
      {open && (
        <div
          id={id}
          role="menu"
          aria-label={label}
          className="absolute top-full right-0 z-30 mt-1 w-64 overflow-hidden rounded-xl border border-line bg-card py-1 shadow-pop"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false)
                item.onSelect()
              }}
              className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-raised focus:bg-raised focus:outline-none disabled:opacity-40"
            >
              {item.icon && <span className="mt-0.5 text-muted">{item.icon}</span>}
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-text">{item.label}</span>
                {item.description && <span className="block text-xs text-muted">{item.description}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
