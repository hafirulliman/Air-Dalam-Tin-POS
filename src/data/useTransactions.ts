import { useCallback, useEffect, useRef, useState } from 'react'
import type { Transaction } from '@/types'
import { errorMessage } from '@/lib/supabase'
import { onResync, onTransactionChange } from '@/store/live'
import { useTrainingMode } from '@/store/mode'
import { previousRange, type DateRange } from '@/lib/dates'
import { fetchTransaction, fetchTransactions, searchTransactions } from './api'

interface Result {
  transactions: Transaction[]
  loading: boolean
  error: string | null
  reload: () => void
  /** ids that arrived live while this screen was open */
  liveIds: Set<string>
}

/**
 * Sales in a date range, kept live:
 * - new sales from any device are added as they happen (Realtime),
 * - voided sales update in place,
 * - everything is re-fetched after a reconnect.
 * Shows sample sales when Training mode is on, real sales otherwise.
 */
export function useTransactions(range: { start: Date; end: Date } | null, opts: { search?: string } = {}): Result {
  const sample = useTrainingMode()
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [liveIds, setLiveIds] = useState<Set<string>>(() => new Set())
  const startMs = range?.start.getTime() ?? 0
  const endMs = range?.end.getTime() ?? 0
  const search = opts.search?.trim() ?? ''
  const live = useRef({ startMs, endMs, sample, search })
  useEffect(() => {
    live.current = { startMs, endMs, sample, search }
  }, [startMs, endMs, sample, search])

  useEffect(() => {
    if (!range && !search) return
    let cancelled = false
    setLoading(true)
    setError(null)
    const request = search
      ? searchTransactions(search, sample)
      : fetchTransactions({ start: new Date(startMs), end: new Date(endMs), sample })
    request
      .then((list) => {
        if (!cancelled) setTransactions(list)
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startMs, endMs, sample, search, reloadKey])

  useEffect(() => {
    const offChange = onTransactionChange(({ type, row }) => {
      const cur = live.current
      if (type === 'DELETE') {
        setTransactions((list) => list.filter((t) => t.id !== row.id))
        return
      }
      if (row.is_sample !== cur.sample) return
      if (cur.search) return // search results are not live-updated
      const at = new Date(row.created_at ?? 0).getTime()
      if (at < cur.startMs || at >= cur.endMs) return
      // The live message has no line items, so load the full sale
      void fetchTransaction(row.id).then((tx) => {
        if (!tx) return
        setTransactions((list) => {
          const exists = list.some((t) => t.id === tx.id)
          const next = exists ? list.map((t) => (t.id === tx.id ? tx : t)) : [tx, ...list]
          return next.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        })
        if (type === 'INSERT') setLiveIds((s) => new Set(s).add(tx.id))
      })
    })
    const offResync = onResync(() => setReloadKey((k) => k + 1))
    return () => {
      offChange()
      offResync()
    }
  }, [])

  const reload = useCallback(() => setReloadKey((k) => k + 1), [])
  return { transactions, loading, error, reload, liveIds }
}

/** One sale, kept live (e.g. shows "Voided" as soon as the owner voids it) */
export function useTransaction(id: string | undefined) {
  const [tx, setTx] = useState<Transaction | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [key, setKey] = useState(0)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    fetchTransaction(id)
      .then((t) => !cancelled && setTx(t))
      .catch((e) => !cancelled && setError(errorMessage(e)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [id, key])

  useEffect(
    () =>
      onTransactionChange(({ type, row }) => {
        if (row.id === id && type === 'UPDATE') setKey((k) => k + 1)
      }),
    [id],
  )

  return { tx, loading, error, reload: () => setKey((k) => k + 1) }
}

/** Sales for a range plus the comparable previous period (for "+12% vs before") */
export function useSalesWithComparison(range: DateRange) {
  // previousRange().start does not depend on the current time, so this stays stable
  const prevStart = previousRange(range).start
  return useTransactions({ start: prevStart, end: range.end })
}
