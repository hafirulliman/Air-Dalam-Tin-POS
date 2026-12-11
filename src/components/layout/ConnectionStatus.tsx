import { StatusDot } from '@/components/ui/Badge'
import { useConnectionState } from '@/store/connection'

/** Online / Offline indicator. Uses the browser's real network status. */
export function ConnectionStatus({ compact }: { compact?: boolean }) {
  const state = useConnectionState()
  const config = {
    online: { tone: 'success' as const, label: 'Online' },
    offline: { tone: 'danger' as const, label: 'Offline' },
    syncing: { tone: 'warning' as const, label: 'Synchronising' },
  }[state]
  return (
    <span title={state === 'offline' ? 'No internet connection on this device' : 'Connected to the internet'}>
      <StatusDot tone={config.tone} label={compact ? '' : config.label} pulse={state !== 'online'} />
      {compact && <span className="sr-only">{config.label}</span>}
    </span>
  )
}
