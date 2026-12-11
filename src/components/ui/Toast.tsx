import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react'
import { cn } from '@/lib/cn'

type ToastTone = 'success' | 'info' | 'error'

interface ToastItem {
  id: number
  tone: ToastTone
  title: string
  description?: string
}

interface ToastValue {
  toast: (t: Omit<ToastItem, 'id'>) => void
}

const ToastContext = createContext<ToastValue | null>(null)
let nextId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: number) => setItems((s) => s.filter((t) => t.id !== id)), [])
  const toast = useCallback(
    (t: Omit<ToastItem, 'id'>) => {
      const id = nextId++
      setItems((s) => [...s.slice(-2), { ...t, id }])
      setTimeout(() => dismiss(id), t.tone === 'error' ? 6000 : 3200)
    },
    [dismiss],
  )
  const value = useMemo(() => ({ toast }), [toast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3 sm:top-auto sm:right-5 sm:bottom-5 sm:left-auto sm:items-end"
        >
          {items.map((t) => (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto flex w-full max-w-sm animate-slide-up items-start gap-3 rounded-2xl border border-line bg-raised/95 p-3.5 shadow-pop backdrop-blur"
            >
              {t.tone === 'success' && <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />}
              {t.tone === 'info' && <Info className="mt-0.5 size-5 shrink-0 text-brand-ink" />}
              {t.tone === 'error' && <TriangleAlert className="mt-0.5 size-5 shrink-0 text-danger-ink" />}
              <div className="min-w-0 flex-1">
                <p className={cn('text-sm font-semibold text-text')}>{t.title}</p>
                {t.description && <p className="mt-0.5 text-xs text-muted">{t.description}</p>}
              </div>
              <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)} className="text-subtle hover:text-text">
                <X className="size-4" />
              </button>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  )
}

export function useToast(): ToastValue {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
