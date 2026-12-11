import { Link } from 'react-router-dom'
import { FlaskConical, Loader2, RefreshCw, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useTrainingMode } from '@/store/mode'

/** Says clearly whether this screen shows real or sample sales */
export function DataSourceNotice({ canManage }: { canManage: boolean }) {
  const training = useTrainingMode()
  if (training) {
    return (
      <div className="flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-3 text-xs leading-relaxed text-warning-ink">
        <FlaskConical className="mt-px size-4 shrink-0" aria-hidden />
        <div>
          <b>Training mode — showing SAMPLE sales only.</b> Real sales are hidden on this device until you turn training mode
          off{canManage ? (
            <>
              {' '}in <Link to="/settings/sample-data" className="underline">Sample data &amp; training</Link>
            </>
          ) : null}
          .
        </div>
      </div>
    )
  }
  return null
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-3 text-xs text-danger-ink">
      <TriangleAlert className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">Couldn’t load data: {message}</span>
      <Button size="sm" variant="secondary" icon={<RefreshCw className="size-3.5" />} onClick={onRetry}>
        Retry
      </Button>
    </div>
  )
}

export function LoadingLine({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-muted" role="status">
      <Loader2 className="size-3.5 animate-spin" aria-hidden />
      {label}
    </div>
  )
}
