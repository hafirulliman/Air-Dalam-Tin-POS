/**
 * Training mode (per device).
 *
 * ON  → new sales are saved as SAMPLE sales (receipt "TEST-…"), they don't
 *       change real stock, and the dashboard / history / reports on this
 *       device show sample data.
 * OFF → real business sales only.
 *
 * Sample and real sales are stored apart (is_sample flag), so sample data
 * can be deleted at any time without touching real sales.
 */
import { useSyncExternalStore } from 'react'

const KEY = 'adt.trainingMode'
const listeners = new Set<() => void>()

export function isTrainingMode(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function setTrainingMode(on: boolean) {
  localStorage.setItem(KEY, on ? '1' : '0')
  listeners.forEach((l) => l())
}

export function useTrainingMode(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      const onStorage = (e: StorageEvent) => e.key === KEY && l()
      window.addEventListener('storage', onStorage)
      return () => {
        listeners.delete(l)
        window.removeEventListener('storage', onStorage)
      }
    },
    isTrainingMode,
  )
}
