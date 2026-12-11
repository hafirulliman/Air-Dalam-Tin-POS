import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Eye, Printer } from 'lucide-react'
import type { PaymentMethod, Transaction } from '@/types'
import { PAYMENT_ICONS } from '@/components/domain/payment'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { Notice } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { ReceiptPreview } from '@/features/printing/ReceiptPreview'
import { cn } from '@/lib/cn'
import { PAYMENT_LABELS, PAYMENT_ORDER, formatRM, formatTime, parseRM } from '@/lib/format'
import { useCart } from '@/store/cart'
import { SaleError, completeSale, newId, useAppData } from '@/store/demoStore'
import { useCurrentUser } from '@/store/session'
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
  const navigate = useNavigate()
  const { toast } = useToast()
  const business = useAppData((s) => s.business)
  const printer = useAppData((s) => s.printer)

  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [cashRaw, setCashRaw] = useState('')
  const [processing, setProcessing] = useState(false)
  const [done, setDone] = useState<Transaction | null>(null)
  const [showReceipt, setShowReceipt] = useState(false)
  // One id per checkout (the parent remounts this dialog for every new checkout),
  // so pressing "Complete" twice can never create two sales
  const [clientRef] = useState(() => newId('checkout'))
  const submitting = useRef(false)
  // Ignore taps on the success screen for a moment, so a double-tap on
  // "Complete sale" cannot instantly dismiss it before the cashier sees the change
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => setArmed(true), 600)
    return () => clearTimeout(t)
  }, [done])

  const cash = parseRM(cashRaw)
  const cashOk = method !== 'cash' || (Number.isFinite(cash) && cash >= totals.total)
  const change = method === 'cash' && Number.isFinite(cash) ? cash - totals.total : 0

  const submit = () => {
    if (submitting.current || !cashOk) return
    submitting.current = true
    setProcessing(true)
    try {
      const tx = completeSale({
        clientRef,
        lines: cart.lines,
        discount: cart.discount,
        paymentMethod: method,
        cashReceived: method === 'cash' ? cash : undefined,
        cashier: { id: user.id, name: user.name },
      })
      cart.clear()
      setDone(tx)
    } catch (e) {
      submitting.current = false
      toast({ tone: 'error', title: 'Sale not completed', description: e instanceof SaleError ? e.message : 'Something went wrong. Please try again.' })
    } finally {
      setProcessing(false)
    }
  }

  if (done) {
    return (
      <Modal open={open} onClose={onClose} size="md" hideClose dismissible={false}>
        <div className="flex flex-col items-center pt-6 text-center">
          <div className="flex size-20 animate-pop items-center justify-center rounded-full bg-success/15 ring-8 ring-success/5">
            <CheckCircle2 className="size-11 text-success" strokeWidth={2.2} />
          </div>
          <h2 className="mt-4 text-xl font-bold text-text">Payment successful</h2>
          <p className="mt-1 text-sm text-muted">
            #{done.receiptNo} · {formatTime(done.createdAt)} · {PAYMENT_LABELS[done.paymentMethod]}
          </p>
          <div className="mt-5 grid w-full grid-cols-2 gap-3">
            <div className="rounded-2xl border border-line bg-raised/60 p-4">
              <div className="text-xs text-muted">Total paid</div>
              <div className="mt-1 text-2xl font-bold text-text tabular">{formatRM(done.total)}</div>
            </div>
            <div className={cn('rounded-2xl border p-4', done.paymentMethod === 'cash' ? 'border-success/30 bg-success/10' : 'border-line bg-raised/60')}>
              <div className="text-xs text-muted">{done.paymentMethod === 'cash' ? 'Change to give' : 'Items'}</div>
              <div className={cn('mt-1 text-2xl font-bold tabular', done.paymentMethod === 'cash' ? 'text-success-ink' : 'text-text')}>
                {done.paymentMethod === 'cash' ? formatRM(done.change ?? 0) : done.items.reduce((s, i) => s + i.quantity, 0)}
              </div>
            </div>
          </div>

          {showReceipt && (
            <div className="mt-5 w-full animate-fade-in rounded-2xl bg-panel p-4">
              <ReceiptPreview tx={done} business={business} paperWidth={printer.paperWidth} showLogo={printer.showLogo} />
            </div>
          )}

          <div className="mt-5 grid w-full grid-cols-2 gap-3">
            <Button variant="secondary" icon={<Eye className="size-4" />} disabled={!armed} onClick={() => setShowReceipt((v) => !v)}>
              {showReceipt ? 'Hide receipt' : 'View receipt'}
            </Button>
            <Button variant="secondary" icon={<Printer className="size-4" />} disabled title="Bluetooth printing is added in Phase 5">
              Print
            </Button>
          </div>
          <p className="mt-2 text-[11px] text-subtle">Receipt printing is connected in Phase 5.</p>
          <div className="mt-4 grid w-full grid-cols-1 gap-3 sm:grid-cols-[1fr_2fr]">
            <Button variant="ghost" disabled={!armed} onClick={() => navigate(`/sales/${done.id}`)}>
              Details
            </Button>
            <Button size="lg" data-autofocus disabled={!armed} onClick={onClose}>
              New order
            </Button>
          </div>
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
        <Button size="xl" variant="success" block loading={processing} disabled={!cashOk || totals.lines.length === 0} onClick={submit}>
          Complete sale · {formatRM(totals.total)}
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
          <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-3 gap-2.5">
            {PAYMENT_ORDER.map((m) => {
              const Icon = PAYMENT_ICONS[m]
              const active = method === m
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setMethod(m)}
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

        {method === 'cash' && (
          <div className="animate-fade-in space-y-3">
            <div className="text-xs font-semibold tracking-wide text-muted">Cash received</div>
            <div className="grid grid-cols-4 gap-2">
              {cashSuggestions(totals.total).map((v, i) => (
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
            <Input inputMode="decimal" prefix="RM" placeholder="Other amount" value={cashRaw} onChange={(e) => setCashRaw(e.target.value)} />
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
