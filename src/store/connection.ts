import { useSyncExternalStore } from 'react'
import { useLiveStatus } from './live'
import { useIsFlushing, useOutbox } from './outbox'

/**
 * Overall connection state shown in the app:
 * - online:        internet OK and live updates connected
 * - syncing:       connecting, reconnecting, or uploading offline sales
 * - offline:       no internet — sales are saved on this device
 */
export type ConnectionState = 'online' | 'offline' | 'syncing'

function subscribe(cb: () => void) {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}

export function useBrowserOnline(): boolean {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true)
}

export function useConnectionState(): { state: ConnectionState; pending: number; failed: number; detail: string } {
  const online = useBrowserOnline()
  const live = useLiveStatus()
  const outbox = useOutbox()
  const flushing = useIsFlushing()
  const pending = outbox.filter((q) => q.state === 'pending').length
  const failed = outbox.filter((q) => q.state === 'failed').length

  if (!online) {
    return {
      state: 'offline',
      pending,
      failed,
      detail: pending ? `No internet. ${pending} sale(s) saved on this device.` : 'No internet connection. Live updates are paused.',
    }
  }
  if (flushing || pending > 0) {
    return { state: 'syncing', pending, failed, detail: `Uploading ${pending} offline sale(s)…` }
  }
  if (live === 'connecting' || live === 'disconnected') {
    return { state: 'syncing', pending, failed, detail: 'Connecting to live updates…' }
  }
  return { state: 'online', pending, failed, detail: 'Connected. Live updates are on.' }
}
