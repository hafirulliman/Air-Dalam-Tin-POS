import { useState } from 'react'
import { CheckCircle2, Eye, Minus, Plus, Printer } from 'lucide-react'
import type { Refund, RefundMethod, Transaction } from '@/types'
import { PAYMENT_ICONS } from '@/components/domain/payment'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { Notice } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { fetchTransaction, rpcRefundSale } from '@/data/api'
import { cn } from '@/lib/cn'
import { formatRM } from '@/lib/format'
import { errorMessage } from '@/lib/supabase'
import { ReceiptPaper } from '@/features/printing/ReceiptPreview'
import { printLines, usePrinter } from '@/features/printing/printer'
import { buildRefundReceipt } from '@/features/printing/receiptFormat'
import { useBrowserOnline } from '@/store/connection'
import { newId, useAppData } from '@/store/dataStore'

const METHODS: { value: RefundMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'qr', label: 'QR Pay' },
]

/** What the customer gets back, the same way the database works it out */
export function estimateRefund(tx: Transaction, picked: Map<string, number>): number {
  const left = tx.total - (tx.refundedTotal ?? 0)
  const everything = tx.items.every((i) => (picked.get(i.id ?? '') ?? 0) === i.quantity - (i.refundedQty ?? 0))
  if (everything) return left
  const gross = tx.items.reduce((s, i) => s + i.unitPrice * (picked.get(i.id ?? '') ?? 0), 0)
  if (!tx.subtotal) return 0
  return Math.min(Math.round((gross * tx.total) / tx.subtotal), left)
}

/** Print (or show, in test mode) a refund slip */
export function usePrintRefund() {
  const business = useAppData((s) => s.business)
  const { settings } = usePrinter()
  const { toast } = useToast()
  return async (refund: Refund, opts: { reprint?: boolean } = {}) => {
    const lines = buildRefundReceipt(refund, business, { paperWidth: settings.paperWidth, showLogo: settings.showLogo, reprint: opts.reprint })
    try {
      await printLines(lines, refund.refundNo, opts)
      toast(
        settings.mode === 'preview'
          ? { tone: 'info', title: 'Test print only', description: 'The printer is in test mode, so nothing was printed.' }
          : { tone: 'success', title: 'Refund slip sent to printer' },
      )
    } catch (e) {
      toast({ tone: 'error', title: 'Could not print', description: e instanceof Error ? e.message : 'Printing failed.' })
    }
  }
}

/**
 * Refund (owner only): choose which drinks, and how many, to refund, and
 * whether the money goes back in cash or by QR. The database calculates
 * the amount from the original sale and saves the refund in the open shift.
 * The parent remounts this dialog for each use, so it always starts fresh.
 */
export function RefundDialog({ tx, open, onClose, onDone }: { tx: Transaction; open: boolean; onClose: () => void; onDone: () => void }) {
  const online = useBrowserOnline()
  const { toast } = useToast()
  const business = useAppData((s) => s.business)
  const { settings: printer, busy: printing } = usePrinter()
  const print = usePrintRefund()
  const [picked, setPicked] = useState<Map<string, number>>(() => new Map())
  const [method, setMethod] = useState<RefundMethod>(tx.paymentMethod === 'qr' ? 'qr' : 'cash')
  const [reason, setReason] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState<Refund | null>(null)
  // The slip is printed only when asked (never automatically)
  const [showSlip, setShowSlip] = useState(false)
  // One id per refund: a double tap or a retry is saved once
  const [clientRef] = useState(() => newId())

  const lines = tx.items.filter((i) => i.id).map((i) => ({ ...i, left: i.quantity - (i.refundedQty ?? 0) }))
  const count = [...picked.values()].reduce((s, n) => s + n, 0)
  const amount = count ? estimateRefund(tx, picked) : 0

  const setQty = (id: string, qty: number) => {
    setConfirming(false)
    setPicked((m) => {
      const next = new Map(m)
      if (qty <= 0) next.delete(id)
      else next.set(id, qty)
      return next
    })
  }
  const pickAll = () => {
    setConfirming(false)
    setPicked(new Map(lines.filter((l) => l.left > 0).map((l) => [l.id!, l.left])))
  }

  const submit = async () => {
    if (!count || saving || !online) return
    if (!confirming) {
      setConfirming(true)
      return
    }
    setSaving(true)
    try {
      const id = await rpcRefundSale({
        clientRef,
        transactionId: tx.id,
        items: [...picked.entries()].map(([itemId, quantity]) => ({ itemId, quantity })),
        method,
        reason: reason.trim(),
      })
      const fresh = await fetchTransaction(tx.id).catch(() => null)
      const refund = fresh?.refunds?.find((r) => r.id === id) ?? null
      onDone()
      if (refund) {
        setDone(refund)
      } else {
        toast({ tone: 'success', title: 'Refund saved' })
        onClose()
      }
    } catch (e) {
      setConfirming(false)
      toast({ tone: 'error', title: 'Refund not saved', description: errorMessage(e) })
    } finally {
      setSaving(false)
    }
  }

  if (done) {
    return (
      <Modal open={open} onClose={onClose} size="md" title={`Refund ${done.refundNo} saved`}>
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl border border-success/30 bg-success/10 p-4">
            <CheckCircle2 className="size-8 shrink-0 text-success" />
            <div className="text-sm text-text">
              Give back <b className="tabular">{formatRM(done.amount)}</b> {done.method === 'cash' ? 'in cash from the drawer' : 'by QR transfer'}.
            </div>
          </div>
          {showSlip && (
            <div className="rounded-2xl bg-panel p-3">
              <ReceiptPaper
                lines={buildRefundReceipt(done, business, { paperWidth: printer.paperWidth, showLogo: printer.showLogo })}
                paperWidth={printer.paperWidth}
                label={`Refund ${done.refundNo}`}
              />
            </div>
          )}
          <p className="text-center text-xs text-muted">Need a refund slip? Tap Print. Otherwise just tap Done.</p>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" icon={<Eye className="size-4" />} onClick={() => setShowSlip((v) => !v)}>
              {showSlip ? 'Hide slip' : 'View slip'}
            </Button>
            <Button
              variant="secondary"
              icon={<Printer className="size-4" />}
              loading={printing}
              onClick={() => {
                void print(done)
                if (printer.mode === 'preview') setShowSlip(true)
              }}
            >
              {printer.mode === 'preview' ? 'Test print' : 'Print slip'}
            </Button>
          </div>
          <Button block size="lg" onClick={onClose}>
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
      dismissible={!saving}
      size="md"
      title={`Refund #${tx.receiptNo}`}
      description="Choose the drinks to refund"
      footer={
        <Button size="xl" block variant="danger" loading={saving} disabled={!count || !online} onClick={() => void submit()}>
          {confirming ? `Tap again to refund ${formatRM(amount)}` : count ? `Refund ${formatRM(amount)}` : 'Choose drinks to refund'}
        </Button>
      }
    >
      <div className="space-y-4 pt-1">
        {!online && <Notice tone="warning">No internet. A refund is saved straight to the database, so it needs the internet.</Notice>}

        <div className="rounded-2xl border border-line">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span className="text-xs font-semibold tracking-wide text-muted">Drinks in this sale</span>
            <button type="button" className="text-xs font-semibold text-brand-ink" onClick={pickAll}>
              Refund all
            </button>
          </div>
          <ul className="divide-y divide-line">
            {lines.map((l) => {
              const qty = picked.get(l.id!) ?? 0
              return (
                <li key={l.id} className={cn('flex items-center gap-3 px-4 py-3', l.left === 0 && 'opacity-50')}>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-text">{l.name}</div>
                    <div className="text-xs text-muted tabular">
                      Bought {l.quantity} × {formatRM(l.unitPrice)}
                      {(l.refundedQty ?? 0) > 0 && ` · ${l.refundedQty} already refunded`}
                    </div>
                  </div>
                  {l.left === 0 ? (
                    <span className="text-xs text-muted">Refunded</span>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Fewer ${l.name}`}
                        disabled={qty === 0}
                        onClick={() => setQty(l.id!, qty - 1)}
                        className="flex size-9 items-center justify-center rounded-lg border border-line bg-raised text-text disabled:opacity-40"
                      >
                        <Minus className="size-4" />
                      </button>
                      <span className="w-8 text-center text-sm font-bold text-text tabular" aria-label={`${l.name} to refund`}>
                        {qty}
                      </span>
                      <button
                        type="button"
                        aria-label={`More ${l.name}`}
                        disabled={qty >= l.left}
                        onClick={() => setQty(l.id!, qty + 1)}
                        className="flex size-9 items-center justify-center rounded-lg border border-line bg-raised text-text disabled:opacity-40"
                      >
                        <Plus className="size-4" />
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>

        <div>
          <div className="mb-2 text-xs font-semibold tracking-wide text-muted">Give the money back by</div>
          <div role="radiogroup" aria-label="Refund method" className="grid grid-cols-2 gap-2.5">
            {METHODS.map((m) => {
              const Icon = PAYMENT_ICONS[m.value]
              const active = method === m.value
              return (
                <button
                  key={m.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => (setMethod(m.value), setConfirming(false))}
                  className={cn(
                    'flex h-14 items-center justify-center gap-2 rounded-2xl border text-sm font-semibold transition-colors',
                    active ? 'border-brand bg-brand/12 text-text ring-1 ring-brand' : 'border-line bg-raised/50 text-muted hover:text-text',
                  )}
                >
                  <Icon className={cn('size-5', active && 'text-brand-ink')} />
                  {m.label}
                </button>
              )
            })}
          </div>
          {method === 'cash' && <p className="mt-2 text-xs text-muted">The cash comes out of the drawer and is taken off the expected cash for this shift.</p>}
          {method === 'qr' && <p className="mt-2 text-xs text-muted">Transfer the money to the customer yourself; this app records it, it does not send money.</p>}
        </div>

        <Input maxLength={200} placeholder="Reason (optional), e.g. wrong drink" aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />

        {tx.discount > 0 && count > 0 && (
          <p className="text-xs text-muted">This order had a discount, so the refund is the discounted price of the chosen drinks.</p>
        )}
        <p className="text-[11px] text-subtle">
          A shift must be open: the refund is counted in it. Refunded drinks go back into stock. A refunded sale can no longer be voided.
        </p>
      </div>
    </Modal>
  )
}
