import { Link } from 'react-router-dom'
import { StatusDot } from '@/components/ui/Badge'
import { useConnectionState } from '@/store/connection'

/**
 * Online / Offline / Syncing indicator. Uses the browser's real network
 * status plus the live-update connection, and the count of sales still
 * waiting on this device. Tapping it opens the upload queue.
 */
export function ConnectionStatus({ compact }: { compact?: boolean }) {
  const { state, pending, failed, detail } = useConnectionState()
  const waiting = pending + failed
  const config = {
    online: { tone: 'success' as const, label: 'Live' },
    offline: { tone: 'danger' as const, label: waiting ? `Offline · ${waiting} saved` : 'Offline' },
    syncing: { tone: 'warning' as const, label: pending ? `Uploading ${pending}` : 'Connecting' },
  }[state]
  const tone = failed > 0 ? ('danger' as const) : config.tone
  const label = failed > 0 && state !== 'offline' ? `${failed} not uploaded` : config.label
  return (
    <Link to="/sync" title={failed ? `${detail} ${failed} sale(s) need attention.` : detail} className="inline-flex rounded-md hover:opacity-80">
      <StatusDot tone={tone} label={compact ? '' : label} pulse={state !== 'online' || failed > 0} />
      <span className="sr-only">{compact ? label : ''} {detail}</span>
    </Link>
  )
}
