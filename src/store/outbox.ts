/**
 * Offline sales queue.
 *
 * If the internet drops while the cashier completes a sale, the sale is
 * saved on this device (never thrown away) and uploaded automatically when
 * the connection returns. Each sale carries a unique id (clientRef), so even
 * if an upload is retried the database records it only once.
 *
 * A queued sale that the database refuses (for example a product was deleted)
 * stays in the list as "needs attention" until the owner deals with it.
 */
import { useSyncExternalStore } from 'react'
import type { Transaction } from '@/types'
import { rpcCompleteSale, type SaleRequest } from '@/data/api'
import { errorMessage, isNetworkError, supabase } from '@/lib/supabase'

export interface QueuedSale {
  request: SaleRequest & { offlineCreatedAt: string }
  /** What the receipt looked like on the device when the sale was made */
  preview: Transaction
  attempts: number
  lastError?: string
  state: 'pending' | 'failed'
}

const KEY = 'adt.outbox.v1'
const listeners = new Set<() => void>()
let flushing = false

function read(): QueuedSale[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as QueuedSale[]
  } catch {
    return []
  }
}

let cache: QueuedSale[] = read()

function write(list: QueuedSale[]) {
  cache = list
  localStorage.setItem(KEY, JSON.stringify(list))
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useOutbox(): QueuedSale[] {
  return useSyncExternalStore(subscribe, () => cache)
}

export function useIsFlushing(): boolean {
  return useSyncExternalStore(subscribe, () => flushing)
}

export function enqueueSale(item: QueuedSale) {
  write([...read().filter((q) => q.request.clientRef !== item.request.clientRef), item])
}

/** Upload queued sales, oldest first. Stops at the first network failure. */
export async function flushOutbox(opts: { includeFailed?: boolean } = {}): Promise<{ uploaded: number }> {
  if (flushing) return { uploaded: 0 }
  const queue = read().filter((q) => q.state === 'pending' || opts.includeFailed)
  if (!queue.length) return { uploaded: 0 }
  // Uploading needs a signed-in user; the queue simply waits until then
  const { data } = await supabase.auth.getSession()
  if (!data.session) return { uploaded: 0 }
  flushing = true
  listeners.forEach((l) => l())
  let uploaded = 0
  try {
    for (const item of queue) {
      try {
        await rpcCompleteSale(item.request, AbortSignal.timeout(20_000))
        write(read().filter((q) => q.request.clientRef !== item.request.clientRef))
        uploaded++
      } catch (e) {
        if (isNetworkError(e)) break
        write(
          read().map((q) =>
            q.request.clientRef === item.request.clientRef
              ? { ...q, attempts: q.attempts + 1, state: 'failed', lastError: errorMessage(e) }
              : q,
          ),
        )
      }
    }
  } finally {
    flushing = false
    listeners.forEach((l) => l())
  }
  return { uploaded }
}

/**
 * Removes one sale from the queue. Only called after the owner explicitly
 * confirms it on the upload-queue screen — never automatically.
 */
export function discardQueued(clientRef: string) {
  write(read().filter((q) => q.request.clientRef !== clientRef))
}

/** Keep trying in the background while there is something to send */
export function startOutboxWorker() {
  const tick = () => {
    if (navigator.onLine && read().some((q) => q.state === 'pending')) void flushOutbox()
  }
  window.addEventListener('online', tick)
  const id = window.setInterval(tick, 20_000)
  tick()
  return () => {
    window.removeEventListener('online', tick)
    window.clearInterval(id)
  }
}
