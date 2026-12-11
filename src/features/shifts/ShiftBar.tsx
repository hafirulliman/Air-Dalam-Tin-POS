import { Clock, CloudOff, FlaskConical } from 'lucide-react'
import type { Shift } from '@/types'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { formatRM, formatTime } from '@/lib/format'

/** Thin strip on the POS screen: which shift is open, and the Close shift button */
export function ShiftBar({
  shift,
  fromCache,
  onClose,
  className,
}: {
  shift: Shift
  fromCache: boolean
  /** Opens the Close shift dialog (kept by the parent, so the report stays on screen after closing) */
  onClose: () => void
  className?: string
}) {
  return (
    <div className={cn('flex items-center gap-3 rounded-xl border border-line bg-raised/60 px-3 py-2', className)}>
      <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', shift.isSample ? 'bg-warning/15 text-warning-ink' : 'bg-success/15 text-success-ink')}>
        {shift.isSample ? <FlaskConical className="size-4" /> : <Clock className="size-4" />}
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-sm font-semibold text-text">
          {shift.isSample ? 'Training shift' : 'Shift'} #{shift.shiftNo} open
        </div>
        <div className="truncate text-xs text-muted">
          Since {formatTime(shift.openedAt)} · {shift.openedByName} · Opening cash {formatRM(shift.openingCash)}
          {fromCache && (
            <span className="ml-1 inline-flex items-center gap-1 text-warning-ink">
              <CloudOff className="size-3" /> offline
            </span>
          )}
        </div>
      </div>
      <Button size="sm" variant="outline" onClick={onClose}>
        Close shift
      </Button>
    </div>
  )
}
