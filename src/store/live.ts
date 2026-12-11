/**
 * Live updates (Supabase Realtime).
 *
 * One connection per signed-in device. When the cashier completes a sale on
 * the tablet, the database broadcasts it and every open dashboard updates
 * without refreshing. Product, category and settings changes flow the same way.
 *
 * Phones pause connections in the background, so whenever the connection
 * comes back (or the app is reopened) we ask every screen to re-fetch,
 * which fills in anything missed while disconnected.
 */
import { useSyncExternalStore } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { toBusiness, toCategory, toProduct, toShift, type BusinessRow, type CategoryRow, type ProductRow, type ShiftRow, type TransactionRow } from '@/data/mappers'
import { applyRemote, applyRemoteBusiness, loadCatalog } from './dataStore'
import { applyRemoteShift, reloadShifts } from './shift'

export type LiveStatus = 'off' | 'connecting' | 'live' | 'disconnected'

/** Sales made after this moment arrived live (shown as "New") */
export const APP_STARTED_AT = Date.now()

type TxListener = (e: { type: 'INSERT' | 'UPDATE' | 'DELETE'; row: Partial<TransactionRow> & { id: string } }) => void
type ResyncListener = () => void

let status: LiveStatus = 'off'
let channel: RealtimeChannel | null = null
let everConnected = false
let lastResync = 0
const statusListeners = new Set<() => void>()
const txListeners = new Set<TxListener>()
const resyncListeners = new Set<ResyncListener>()

function setStatus(s: LiveStatus) {
  if (s === status) return
  status = s
  statusListeners.forEach((l) => l())
}

export function useLiveStatus(): LiveStatus {
  return useSyncExternalStore(
    (l) => {
      statusListeners.add(l)
      return () => statusListeners.delete(l)
    },
    () => status,
  )
}

export function onTransactionChange(l: TxListener) {
  txListeners.add(l)
  return () => {
    txListeners.delete(l)
  }
}

export function onResync(l: ResyncListener) {
  resyncListeners.add(l)
  return () => {
    resyncListeners.delete(l)
  }
}

/** Ask every screen to reload its data (after reconnecting) */
export function requestResync() {
  if (Date.now() - lastResync < 3000) return
  lastResync = Date.now()
  void loadCatalog()
  reloadShifts()
  resyncListeners.forEach((l) => l())
}

export function startLive() {
  if (channel) return
  setStatus('connecting')
  channel = supabase
    .channel('adt-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, (p) => {
      const row = (p.eventType === 'DELETE' ? p.old : p.new) as TransactionRow
      txListeners.forEach((l) => l({ type: p.eventType, row }))
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, (p) => {
      if (p.eventType === 'DELETE') applyRemote('products', null, (p.old as ProductRow).id)
      else applyRemote('products', toProduct(p.new as ProductRow))
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, (p) => {
      if (p.eventType === 'DELETE') applyRemote('categories', null, (p.old as CategoryRow).id)
      else applyRemote('categories', toCategory(p.new as CategoryRow))
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'shifts' }, (p) => {
      if (p.eventType !== 'DELETE') applyRemoteShift(toShift(p.new as ShiftRow))
      else reloadShifts()
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'business_settings' }, (p) => {
      applyRemoteBusiness(toBusiness(p.new as BusinessRow))
    })
    .subscribe((s) => {
      if (s === 'SUBSCRIBED') {
        setStatus('live')
        // Coming back after a drop: fetch whatever happened meanwhile
        if (everConnected) requestResync()
        everConnected = true
      } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') {
        setStatus(channel ? 'disconnected' : 'off')
      }
    })
}

export function stopLive() {
  if (!channel) return
  const c = channel
  channel = null
  everConnected = false
  void supabase.removeChannel(c)
  setStatus('off')
}

/** Keep the token used by Realtime in step with the signed-in session */
export function setLiveAuth(accessToken: string | null) {
  if (accessToken) void supabase.realtime.setAuth(accessToken)
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => channel && requestResync())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && channel) requestResync()
  })
}
