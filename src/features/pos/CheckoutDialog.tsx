import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, CloudOff, FlaskConical, Printer } from 'lucide-react'
import type { PaymentMethod, Transaction } from '@/types'
import { PAYMENT_ICONS } from '@/components/domain/payment'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { Notice } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { ReceiptPreview } from '@/features/printing/ReceiptPreview'
import { cn } from '@/lib/cn'
import { CHECKOUT_METHODS, PAYMENT_LABELS, formatRM, formatTime, paymentParts, parseRM } from '@/lib/format'
import { useCart } from '@/store/cart'
import { newId, useAppData } from '@/store/dataStore'
import { useTrainingMode } from '@/store/mode'
import { printOrderSlip, printReceipt, usePrinter } from '@/features/printing/printer'
import { SaleError, completeSale } from './saleService'
import { useCurrentUser } from '@/store/session'
import { loadShift } from '@/store/shift'
import type { CartTotals } from './cartMath'

/** Cash amounts a customer is likely to hand over */
function cashSuggestions(total: number): number[] {
  const notes = [500, 1000, 2000, 5000, 10000]
  const out = [total]
  for (const n of notes) {
    const rounded = Math.ceil(total / n) * n
    if (rounded > total && !out.includes(rounded)) out.push(rounded)
    if (out.length >= 4) break
  }
  return out
}

export function CheckoutDialog({ open, onClose, totals }: { open: boolean; onClose: () => void; totals: CartTotals }) {
  const user = useCurrentUser()
  const cart = useCart()
  const { toast } = useToast()
  const business = useAppData((s) => s.business)
  const { settings: printer, busy: printing } = usePrinter()
  const training = useTrainingMode()

  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [cashRaw, setCashRaw] = useState('')
  // Split payment: the cash part the customer pays; the rest is paid by QR
  const [cashPartRaw, setCashPartRaw] = useState('')
  const [processing, setProcessing] = useState(false)
  const [done, setDone] = useState<Transaction | null>(null)
  const [queued, setQueued] = useState(false)
  const [showReceipt, setShowReceipt] = useState(false)
  // One id per checkout (the parent remounts this dialog for every new checkout),
  // so pressing "Complete" twice can never create two sales
  const [clientRef] = useState(() => newId())
  const submitting = useRef(false)
  // Ignore taps on the success screen for a moment, so a double-tap on
  // "Complete sale" cannot instantly dismiss it before the cashier sees the change
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => setArmed(true), 600)
    return () => clearTimeout(t)
  }, [done])

  const split = method === 'split'
  const cashPart = parseRM(cashPartRaw)
  const splitOk = split && Number.isFinite(cashPart) && cashPart > 0 && cashPart < totals.total
  const qrPart = splitOk ? totals.total - cashPart : 0
  // Cash the customer must hand over: the whole total, or the cash part of a split
  const cashDue = split ? (splitOk ? cashPart : 0) : totals.total
  // For a split, an empty "cash received" means the exact cash part
  const cash = split && !cashRaw.trim() ? cashDue : parseRM(cashRaw)
  const takesCash = method === 'cash' || split
  const cashOk = split ? splitOk && Number.isFinite(cash) && cash >= cashDue : method !== 'cash' || (Number.isFinite(cash) && cash >= totals.total)
  const change = takesCash && Number.isFinite(cash) && cash >= cashDue ? cash - cashDue : 0
  const pickMethod = (m: PaymentMethod) => {
    if (m === method) return
    setMethod(m)
    setCashRaw('')
    setCashPartRaw('')
  }

  /** Order slip: drinks to make, no prices. Also for offline sales (temporary number). */
  const printOrder = async (tx: Transaction) => {
    try {
      await printOrderSlip(tx, business)
      if (printer.mode === 'preview') toast({ tone: 'info', title: 'Test print only', description: 'No printer is used in test mode. The order slip is in Printer Settings.' })
    } catch (e) {
      toast({ tone: 'error', title: 'Order slip not printed', description: e instanceof Error ? e.message : 'Printing failed.' })
    }
  }

  const print = async (tx: Transaction) => {
    try {
      await printReceipt(tx, business)
      toast(
        printer.mode === 'preview'
          ? { tone: 'info', title: 'Test print only', description: 'No printer is used in test mode. See the receipt below or in Printer Settings.' }
          : { tone: 'success', title: 'Sent to printer' },
      )
      if (printer.mode === 'preview') setShowReceipt(true)
    } catch (e) {
      toast({ tone: 'error', title: 'Could not print', description: e instanceof Error ? e.message : 'Printing failed.' })
    }
  }

  const submit = async () => {
    if (submitting.current || !cashOk) return
    submitting.current = true
    setProcessing(true)
    try {
      const result = await completeSale({
        clientRef,
        lines: cart.lines,
        discount: cart.discount,
        paymentMethod: method,
        cashReceived: takesCash ? cash : undefined,
        qrAmount: split ? qrPart : undefined,
        isSample: training,
        cashier: { id: user.id, name: user.name },
      })
      cart.clear()
      setQueued(result.queued)
      setDone(result.tx)
      // Printer jobs run one after another: order slip first, then the receipt
      if (printer.mode === 'bluetooth') {
        if (printer.autoPrintOrder) void printOrder(result.tx)
        if (printer.autoPrint && !result.queued) void print(result.tx)
      } else if (printer.autoPrint && !result.queued) void print(result.tx)
    } catch (e) {
      // Nothing was saved, so the same order can be tried again safely
      submitting.current = false
      // The shift was closed on another device: show the Open shift screen
      if (e instanceof SaleError && /No shift is open/.test(e.message)) void loadShift(training)
      toast({ tone: 'error', title: 'Sale not completed', description: e instanceof SaleError ? e.message : 'Something went wrong. Please try again.' })
    } finally {
      setProcessing(false)
    }
  }

  if (done) {
    const doneCash = done.paymentMethod === 'cash' || done.paymentMethod === 'split'
    return (
      <Modal open={open} onClose={onClose} size="md" hideClose dismissible={false}>
        <div className="flex flex-col items-center pt-6 text-center">
          <div
            className={cn(
              'flex size-20 animate-pop items-center justify-center rounded-full ring-8',
              queued ? 'bg-warning/15 ring-warning/5' : 'bg-success/15 ring-success/5',
            )}
          >
            {queued ? <CloudOff className="size-10 text-warning" /> : <CheckCircle2 className="size-11 text-success" strokeWidth={2.2} />}
          </div>
          <h2 className="mt-4 text-xl font-bold text-text">{queued ? 'Sale saved on this device' : done.isSample ? 'Test sale recorded' : 'Payment recorded'}</h2>
          <p className="mt-1 text-sm text-muted">
            {queued ? "Temporary no. " : "#"}
            {done.receiptNo} · {formatTime(done.createdAt)} · {PAYMENT_LABELS[done.paymentMethod]}
          </p>
          {done.paymentMethod === 'split' && (
            <p className="mt-1 text-sm font-medium text-text tabular">
              QR {formatRM(paymentParts(done).qr ?? 0)} + Cash {formatRM(paymentParts(done).cash ?? 0)}
            </p>
          )}
          {queued && (
            <p className="mt-3 rounded-xl bg-warning/10 px-3 py-2 text-xs leading-relaxed text-warning-ink">
              No internet right now. This sale is stored on this device and will upload automatically when the connection
              returns. It does not appear on other devices until then. Don’t clear the browser data or uninstall the app.
            </p>
          )}
          {done.isSample && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-warning-ink">
              <FlaskConical className="size-3.5" /> Training mode: saved as SAMPLE data, not a real sale. Stock is not changed.
            </p>
          )}
          <div className="mt-5 grid w-full grid-cols-2 gap-3">
            <div className="rounded-2xl border border-line bg-raised/60 p-4">
              <div className="text-xs text-muted">Total paid</div>
              <div className="mt-1 text-2xl font-bold text-text tabular">{formatRM(done.total)}</div>
            </div>
            <div className={cn('rounded-2xl border p-4', doneCash ? 'border-success/30 bg-success/10' : 'border-line bg-raised/60')}>
              <div className="text-xs text-muted">{doneCash ? 'Change to give' : 'Items'}</div>
              <div className={cn('mt-1 text-2xl font-bold tabular', doneCash ? 'text-success-ink' : 'text-text')}>
                {doneCash ? formatRM(done.change ?? 0) : done.items.reduce((s, i) => s + i.quantity, 0)}
              </div>
            </div>
          </div>

          {showReceipt && (
            <div className="mt-5 w-full animate-fade-in rounded-2xl bg-panel p-4">
              <ReceiptPreview tx={done} business={business} paperWidth={printer.paperWidth} showLogo={printer.showLogo} />
            </div>
          )}

          <Button variant="secondary" block className="mt-5" icon={<Printer className="size-4" />} disabled={!armed || printing} onClick={() => void print(done)}>
            {printer.mode === 'preview' ? 'Receipt (test print)' : 'Print receipt'}
          </Button>
          {printer.mode === 'preview' && <p className="mt-2 text-[11px] text-subtle">Printer is in test mode: receipts are shown on screen, nothing is printed.</p>}
          <Button size="lg" block className="mt-4" data-autofocus disabled={!armed} onClick={onClose}>
            New order
          </Button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!processing}
      title="Checkout"
      description={`${totals.itemCount} item${totals.itemCount === 1 ? '' : 's'}`}
      size="md"
      footer={
        <Button size="xl" variant={training ? 'secondary' : 'success'} block loading={processing} disabled={!cashOk || totals.lines.length === 0} onClick={() => void submit()}>
          {training ? 'Complete TEST sale' : 'Complete sale'} · {formatRM(totals.total)}
        </Button>
      }
    >
      <div className="space-y-5 pt-1">
        <div className="rounded-2xl border border-line bg-panel p-4 text-center">
          <div className="text-xs font-medium tracking-wide text-muted uppercase">Amount due</div>
          <div className="mt-1 text-4xl font-bold tracking-tight text-brand-ink tabular">{formatRM(totals.total)}</div>
          {totals.discountAmount > 0 && (
            <div className="mt-1 text-xs text-muted tabular">
              {formatRM(totals.subtotal)} − {formatRM(totals.discountAmount)} discount
            </div>
          )}
        </div>

        <div>
          <div className="mb-2 text-xs font-semibold tracking-wide text-muted">Payment method</div>
          <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-4 gap-2.5">
            {CHECKOUT_METHODS.map((m) => {
              const Icon = PAYMENT_ICONS[m]
              const active = method === m
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => pickMethod(m)}
                  className={cn(
                    'flex h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border text-sm font-semibold transition-colors',
                    active ? 'border-brand bg-brand/12 text-text ring-1 ring-brand' : 'border-line bg-raised/50 text-muted hover:text-text',
                  )}
                >
                  <Icon className={cn('size-6', active && 'text-brand-ink')} />
                  {PAYMENT_LABELS[m]}
                </button>
              )
            })}
          </div>
        </div>

        {split && (
          <div className="animate-fade-in space-y-3">
            <div className="text-xs font-semibold tracking-wide text-muted">Cash part</div>
            <Input
              inputMode="decimal"
              prefix="RM"
              placeholder="How much in cash?"
              value={cashPartRaw}
              onChange={(e) => {
                setCashPartRaw(e.target.value)
                setCashRaw('')
              }}
            />
            {cashPartRaw.trim() && !splitOk && (
              <p className="text-xs text-danger-ink">Enter an amount between RM0.01 and {formatRM(Math.max(totals.total - 1, 0))}.</p>
            )}
            <div className="flex items-center justify-between rounded-xl bg-brand/10 px-4 py-3 text-brand-ink">
              <span className="text-sm font-medium">QR part (transfer)</span>
              <span className="text-xl font-bold tabular">{formatRM(qrPart)}</span>
            </div>
            {splitOk && (
              <Notice>
                Check the QR transfer of <b>{formatRM(qrPart)}</b> on your phone, and take <b>{formatRM(cashPart)}</b> in cash, before you
                press <b>Complete sale</b>.
              </Notice>
            )}
          </div>
        )}

        {takesCash && (!split || splitOk) && (
          <div className="animate-fade-in space-y-3">
            <div className="text-xs font-semibold tracking-wide text-muted">Cash received</div>
            <div className="grid grid-cols-4 gap-2">
              {cashSuggestions(cashDue).map((v, i) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setCashRaw((v / 100).toFixed(2))}
                  className={cn(
                    'h-11 rounded-xl border text-sm font-semibold tabular transition-colors',
                    cash === v ? 'border-brand bg-brand/12 text-text' : 'border-line bg-raised text-text hover:bg-hover',
                  )}
                >
                  {i === 0 ? 'Exact' : formatRM(v).replace('.00', '')}
                </button>
              ))}
            </div>
            <Input inputMode="decimal" prefix="RM" placeholder={split ? 'Other amount (empty = exact)' : 'Other amount'} value={cashRaw} onChange={(e) => setCashRaw(e.target.value)} />
            <div
              className={cn(
                'flex items-center justify-between rounded-xl px-4 py-3',
                cashRaw && !cashOk ? 'bg-danger/10 text-danger-ink' : 'bg-success/10 text-success-ink',
              )}
            >
              <span className="text-sm font-medium">{cashRaw && !cashOk ? 'Not enough cash' : 'Change'}</span>
              <span className="text-xl font-bold tabular">{cashOk && cashRaw ? formatRM(change) : formatRM(0)}</span>
            </div>
          </div>
        )}

        {method === 'qr' && (
          <Notice className="animate-fade-in">
            Show your DuitNow / e-wallet QR code to the customer. Press <b>Complete sale</b> only after you see the payment
            confirmation on your phone. (This app records the payment; it does not process it.)
          </Notice>
        )}
        {method === 'card' && (
          <Notice className="animate-fade-in">
            Charge <b>{formatRM(totals.total)}</b> on your card terminal. Press <b>Complete sale</b> after the terminal shows
            “Approved”. (This app records the payment; it does not process it.)
          </Notice>
        )}
      </div>
    </Modal>
  )
}
