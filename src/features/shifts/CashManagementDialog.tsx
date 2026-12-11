import { useCallback, useEffect, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Loader2 } from 'lucide-react'
import type { Shift, ShiftReport } from '@/types'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { Notice } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { rpcAddCashMovement, rpcShiftSummary } from '@/data/api'
import { cn } from '@/lib/cn'
import { formatRM, formatTime, parseRM } from '@/lib/format'
import { errorMessage } from '@/lib/supabase'
import { useBrowserOnline } from '@/store/connection'
import { newId } from '@/store/dataStore'

/**
 * Cash management: record cash put into the drawer (pay in) or taken out
 * of it (pay out, e.g. paying the ice supplier) during the open shift, so
 * the expected cash on the close-shift report is right.
 * Needs the internet: the entry is saved straight to the database.
 */
export function CashManagementDialog({ shift, open, onClose }: { shift: Shift; open: boolean; onClose: () => void }) {
  const online = useBrowserOnline()
  const { toast } = useToast()
  const [raw, setRaw] = useState('')
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState<'pay_in' | 'pay_out' | null>(null)
  const [summary, setSummary] = useState<ShiftReport | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  // One id per entry: a double tap or a retry after a timeout saves it once.
  // A new id is made only after an entry is saved.
  const [clientRef, setClientRef] = useState(() => newId())

  const amount = raw.trim() === '' ? Number.NaN : parseRM(raw)
  const valid = Number.isFinite(amount) && amount > 0 && amount <= 10_000_000

  const refresh = useCallback(() => {
    rpcShiftSummary(shift.id)
      .then((r) => (setSummary(r), setLoadError(null)))
      .catch((e) => setLoadError(errorMessage(e)))
  }, [shift.id])

  useEffect(() => {
    if (open && online) refresh()
  }, [open, online, refresh])

  const submit = async (type: 'pay_in' | 'pay_out') => {
    if (!valid || busy) return
    setBusy(type)
    try {
      await rpcAddCashMovement({ clientRef, type, amount, comment: comment.trim(), sample: shift.isSample })
      toast({
        tone: 'success',
        title: type === 'pay_in' ? `Pay in ${formatRM(amount)} saved` : `Pay out ${formatRM(amount)} saved`,
        description: comment.trim() || undefined,
      })
      setRaw('')
      setComment('')
      setClientRef(newId())
      refresh()
    } catch (e) {
      toast({ tone: 'error', title: 'Not saved', description: errorMessage(e) })
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal open={open} onClose={onClose} dismissible={!busy} size="md" title="Cash management" description={`Shift #${shift.shiftNo} · pay in or take cash out of the drawer`}>
      <div className="space-y-4 pt-1">
        {!online && (
          <Notice tone="warning">
            <b>No internet.</b> Pay in / pay out is saved straight to the database, so it needs the internet. Write it down
            and enter it when the connection is back.
          </Notice>
        )}

        <Field label="Amount" htmlFor="cash-amount">
          <Input id="cash-amount" inputMode="decimal" prefix="RM" placeholder="0.00" value={raw} onChange={(e) => setRaw(e.target.value)} />
        </Field>
        <Field label="Comment" htmlFor="cash-comment" hint="e.g. Ice supplier, small change for the drawer">
          <Input id="cash-comment" maxLength={120} placeholder="What is it for?" value={comment} onChange={(e) => setComment(e.target.value)} />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Button
            size="lg"
            variant="secondary"
            icon={<ArrowDownLeft className="size-4" />}
            disabled={!valid || !online || (!!busy && busy !== 'pay_in')}
            loading={busy === 'pay_in'}
            onClick={() => void submit('pay_in')}
          >
            Pay in
          </Button>
          <Button
            size="lg"
            variant="secondary"
            icon={<ArrowUpRight className="size-4" />}
            disabled={!valid || !online || (!!busy && busy !== 'pay_out')}
            loading={busy === 'pay_out'}
            onClick={() => void submit('pay_out')}
          >
            Pay out
          </Button>
        </div>
        <p className="text-[11px] leading-relaxed text-subtle">
          <b>Pay in</b> = cash put into the drawer. <b>Pay out</b> = cash taken out of the drawer (for example paying the ice
          supplier). Both are shown on the close-shift report.
        </p>

        <div className="rounded-2xl border border-line bg-raised/50">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span className="text-xs font-semibold tracking-wide text-muted">This shift</span>
            {summary && (
              <span className="text-xs text-muted">
                Cash in drawer should be <b className="text-text tabular">{formatRM(summary.cash.expected)}</b>
              </span>
            )}
          </div>
          {loadError ? (
            <p className="px-4 py-3 text-xs text-danger-ink">Could not load: {loadError}</p>
          ) : !summary ? (
            online && (
              <div className="flex items-center justify-center py-5 text-xs text-muted">
                <Loader2 className="mr-2 size-4 animate-spin" /> Loading…
              </div>
            )
          ) : summary.movements.length === 0 ? (
            <p className="px-4 py-4 text-center text-xs text-muted">No pay in / pay out yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {[...summary.movements].reverse().map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded-lg',
                      m.type === 'pay_in' ? 'bg-success/15 text-success-ink' : 'bg-warning/15 text-warning-ink',
                    )}
                  >
                    {m.type === 'pay_in' ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-text">{m.comment || (m.type === 'pay_in' ? 'Pay in' : 'Pay out')}</span>
                    <span className="block text-xs text-muted">
                      {m.type === 'pay_in' ? 'Pay in' : 'Pay out'} · {formatTime(m.createdAt)} · {m.byName}
                    </span>
                  </span>
                  <span className={cn('text-sm font-semibold tabular', m.type === 'pay_in' ? 'text-success-ink' : 'text-warning-ink')}>
                    {m.type === 'pay_in' ? '+' : '−'}
                    {formatRM(m.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  )
}
