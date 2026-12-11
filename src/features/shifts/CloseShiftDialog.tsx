import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Loader2 } from 'lucide-react'
import type { Shift, ShiftReport } from '@/types'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { KeyValue, Notice } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/lib/cn'
import { formatDateTime, formatRM, parseRM } from '@/lib/format'
import { errorMessage } from '@/lib/supabase'
import { usePrinter } from '@/features/printing/printer'
import { useBrowserOnline } from '@/store/connection'
import { useOutbox } from '@/store/outbox'
import { closeShift } from '@/store/shift'
import { rpcShiftSummary } from '@/data/api'
import { ShiftReportPanel, usePrintShiftReport } from './ShiftReportPanel'

/**
 * Close shift: shows the shift's sales so far, the cashier counts the cash
 * in the drawer, closes the shift and prints the close-shift report.
 * The parent remounts this dialog for each use, so it always starts fresh.
 */
export function CloseShiftDialog({ shift, open, onClose }: { shift: Shift; open: boolean; onClose: () => void }) {
  const online = useBrowserOnline()
  const outbox = useOutbox()
  const { toast } = useToast()
  const { settings: printer } = usePrinter()
  const print = usePrintShiftReport()
  const [summary, setSummary] = useState<ShiftReport | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [countedRaw, setCountedRaw] = useState('')
  const [note, setNote] = useState('')
  const [closing, setClosing] = useState(false)
  // First tap asks for confirmation, so the shift is never closed by accident
  const [confirming, setConfirming] = useState(false)
  const [done, setDone] = useState<ShiftReport | null>(null)

  // Sales of this mode still waiting on this device must reach the database first
  const waiting = outbox.filter((q) => q.request.isSample === shift.isSample)

  useEffect(() => {
    if (!open || !online) return
    let cancelled = false
    rpcShiftSummary(shift.id)
      .then((r) => !cancelled && (setSummary(r), setLoadError(null)))
      .catch((e) => !cancelled && setLoadError(errorMessage(e)))
    return () => {
      cancelled = true
    }
  }, [open, online, shift.id, waiting.length])

  const counted = countedRaw.trim() === '' ? undefined : parseRM(countedRaw)
  const countedValid = counted === undefined || (Number.isFinite(counted) && counted >= 0)
  const difference = summary && counted !== undefined && Number.isFinite(counted) ? counted - summary.cash.expected : undefined
  const canClose = online && !!summary && countedValid && waiting.length === 0 && !closing

  const submit = async () => {
    if (!canClose) return
    if (!confirming) {
      setConfirming(true)
      return
    }
    setClosing(true)
    try {
      const report = await closeShift(shift, counted, note.trim())
      setDone(report)
      if (printer.autoPrint) void print(report)
    } catch (e) {
      toast({ tone: 'error', title: 'Shift not closed', description: errorMessage(e) })
    } finally {
      setClosing(false)
    }
  }

  if (done) {
    return (
      <Modal open={open} onClose={onClose} size="md" title={`Shift #${done.shift.shiftNo} closed`}>
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl border border-success/30 bg-success/10 p-4">
            <CheckCircle2 className="size-8 shrink-0 text-success" />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-text">Net sales {formatRM(done.sales.net)}</div>
              <div className="text-xs text-muted">
                {done.sales.orders} orders · expected cash {formatRM(done.cash.expected)}
                {done.cash.difference !== undefined && ` · difference ${done.cash.difference > 0 ? '+' : ''}${formatRM(done.cash.difference)}`}
              </div>
            </div>
          </div>
          <ShiftReportPanel report={done} />
          <Button block variant="secondary" onClick={onClose}>
            Done
          </Button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!closing}
      size="md"
      title={`Close shift #${shift.shiftNo}`}
      description={`Opened ${formatDateTime(shift.openedAt)} by ${shift.openedByName}`}
      footer={
        <Button size="xl" block variant="danger" loading={closing} disabled={!canClose} onClick={() => void submit()}>
          {confirming ? 'Tap again to close the shift' : 'Close shift'}
        </Button>
      }
    >
      <div className="space-y-4 pt-1">
        {!online && (
          <Notice tone="warning">
            <b>No internet.</b> The shift can only be closed online, because the report is calculated from the sales saved in
            the database.
          </Notice>
        )}
        {waiting.length > 0 && (
          <Notice tone="warning">
            {waiting.length} sale(s) from this shift are still saved only on this device. They must be uploaded before the
            shift is closed, otherwise the report would be missing them.{' '}
            <Link to="/sync" className="font-semibold underline" onClick={onClose}>
              Open the upload queue
            </Link>
          </Notice>
        )}
        {loadError && <Notice tone="warning">Could not load the shift's sales: {loadError}</Notice>}

        {online && !summary && !loadError && (
          <div className="flex items-center justify-center py-8 text-sm text-muted">
            <Loader2 className="mr-2 size-4 animate-spin" /> Loading this shift's sales…
          </div>
        )}

        {summary && (
          <>
            <div className="rounded-2xl border border-line bg-raised/50 px-4 py-2">
              <KeyValue label="Orders" value={summary.sales.orders} />
              <KeyValue label="Net sales" value={formatRM(summary.sales.net)} strong />
              {summary.payments.map((p) => (
                <KeyValue key={p.method} label={`${p.label} (${p.orders})`} value={formatRM(p.total)} />
              ))}
              {summary.refunds.count > 0 && (
                <>
                  <KeyValue label={`Refunds (${summary.refunds.count})`} value={`−${formatRM(summary.refunds.total)}`} />
                  <KeyValue label="Net after refunds" value={formatRM(summary.sales.net - summary.refunds.total)} strong />
                </>
              )}
            </div>
            <div className="rounded-2xl border border-line bg-raised/50 px-4 py-2">
              <KeyValue label="Opening cash" value={formatRM(summary.cash.opening)} />
              <KeyValue label="Cash sales" value={formatRM(summary.cash.cashSales)} />
              {summary.cash.cashRefunds > 0 && <KeyValue label="Cash refunds" value={`−${formatRM(summary.cash.cashRefunds)}`} />}
              {summary.cash.payIn > 0 && <KeyValue label="Pay in" value={`+${formatRM(summary.cash.payIn)}`} />}
              {summary.cash.payOut > 0 && <KeyValue label="Pay out" value={`−${formatRM(summary.cash.payOut)}`} />}
              <KeyValue label="Expected cash in drawer" value={formatRM(summary.cash.expected)} strong />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold tracking-wide text-muted">Counted cash in drawer (optional)</div>
              <Input
                inputMode="decimal"
                prefix="RM"
                placeholder={(summary.cash.expected / 100).toFixed(2)}
                aria-label="Counted cash"
                value={countedRaw}
                onChange={(e) => (setCountedRaw(e.target.value), setConfirming(false))}
              />
              {!countedValid && <p className="text-xs text-danger-ink">Enter a valid amount.</p>}
              {difference !== undefined && (
                <div
                  className={cn(
                    'flex items-center justify-between rounded-xl px-4 py-3',
                    difference === 0 ? 'bg-success/10 text-success-ink' : 'bg-warning/10 text-warning-ink',
                  )}
                >
                  <span className="text-sm font-medium">
                    {difference === 0 ? 'Cash matches' : difference > 0 ? 'Over (more cash than expected)' : 'Short (less cash than expected)'}
                  </span>
                  <span className="text-lg font-bold tabular">
                    {difference > 0 ? '+' : ''}
                    {formatRM(difference)}
                  </span>
                </div>
              )}
            </div>
            <Textarea rows={2} maxLength={300} placeholder="Note (optional), e.g. RM10 taken for ice" aria-label="Note" value={note} onChange={(e) => setNote(e.target.value)} />
          </>
        )}
      </div>
    </Modal>
  )
}
