import { useSyncExternalStore } from 'react'

/**
 * Reports whether this device currently has a network connection.
 * This is real browser detection. (The "Synchronising" state is added in
 * Phase 4, once there is a live database to synchronise with.)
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

export function useConnectionState(): ConnectionState {
  return useSyncExternalStore(
    subscribe,
    () => (navigator.onLine ? 'online' : 'offline'),
    () => 'online',
  )
}
