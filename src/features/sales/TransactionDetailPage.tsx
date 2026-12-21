import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Ban, Calendar, ClipboardList, Clock, FlaskConical, Printer, ReceiptText, Undo2, User } from 'lucide-react'
import { Page } from '@/components/layout/AppShell'
import { ProductImage } from '@/components/brand/DrinkCup'
import { PAYMENT_ICONS } from '@/components/domain/payment'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Menu } from '@/components/ui/Menu'
import { EmptyState, KeyValue, Notice } from '@/components/ui/misc'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { LoadError, LoadingLine } from '@/components/domain/DataNotices'
import { useTransaction } from '@/data/useTransactions'
import { voidSale } from '@/data/api'
import { errorMessage } from '@/lib/supabase'
import { printOrderSlip, printReceipt, usePrinter, type PrintJob } from '@/features/printing/printer'
import { ReceiptPaper } from '@/features/printing/ReceiptPreview'
import { PAYMENT_LABELS, formatDate, formatRM, formatTime, paymentParts } from '@/lib/format'
import { useAppData } from '@/store/dataStore'
import { useCurrentUser } from '@/store/session'
import { RefundDialog, usePrintRefund } from './RefundDialog'
import { startOfDay } from '@/lib/dates'

export function TransactionDetailPage() {
  const { id } = useParams()
  const user = useCurrentUser()
  const { tx, loading, error, reload } = useTransaction(id)
  const products = useAppData((s) => s.products)
  const business = useAppData((s) => s.business)
  const { settings: printer } = usePrinter()
  const { toast } = useToast()
  // Test mode: show what would have printed
  const [testSlip, setTestSlip] = useState<PrintJob | null>(null)
  const [confirmVoid, setConfirmVoid] = useState(false)
  const [refundKey, setRefundKey] = useState(0)
  const [refundOpen, setRefundOpen] = useState(false)
  const printRefund = usePrintRefund()
  const isOwner = user.role === 'owner'

  if (loading && !tx) {
    return (
      <Page>
        <LoadingLine label="Loading transaction…" />
      </Page>
    )
  }
  if (error && !tx) {
    return (
      <Page>
        <LoadError message={error} onRetry={reload} />
      </Page>
    )
  }

  // Cashiers can't read older sales: the database returns nothing for them
  if (!tx) {
    return (
      <Page>
        <Card>
          <EmptyState
            icon={<ReceiptText />}
            title="Transaction not found"
            description={isOwner ? 'It may have been removed, or the link is wrong.' : 'Cashiers can only open today’s transactions.'}
            action={
              <Link to="/sales">
                <Button variant="secondary">Back to sales</Button>
              </Link>
            }
          />
        </Card>
      </Page>
    )
  }

  const PayIcon = PAYMENT_ICONS[tx.paymentMethod]
  const byId = new Map(products.map((p) => [p.id, p]))
  const units = tx.items.reduce((s, i) => s + i.quantity, 0)
  const refunds = tx.refunds ?? []
  const refunded = tx.refundedTotal ?? 0
  // Owner: any sale. Cashier: today's sales (the only ones a cashier can open)
  // Cashiers may refund only today's sales (the database checks this too)
  const fromToday = new Date(tx.createdAt) >= startOfDay(new Date())
  const canRefund = (isOwner || fromToday) && tx.status === 'completed' && !tx.pending && tx.items.some((i) => i.id && i.quantity > (i.refundedQty ?? 0))
  const canVoid = isOwner && tx.status === 'completed' && refunds.length === 0

  const reprint = async (kind: 'order' | 'receipt') => {
    try {
      const job =
        kind === 'receipt'
          ? await printReceipt(tx, business, { reprint: true })
          : await printOrderSlip(tx, business, { reprint: true })
      if (printer.mode === 'preview') setTestSlip(job)
      else toast({ tone: 'success', title: kind === 'receipt' ? 'Receipt sent to printer' : 'Order slip sent to printer' })
    } catch (e) {
      toast({ tone: 'error', title: 'Could not print', description: e instanceof Error ? e.message : 'Printing failed.' })
    }
  }

  const doVoid = async () => {
    setConfirmVoid(false)
    try {
      await voidSale(tx.id)
      toast({ tone: 'success', title: 'Sale voided', description: tx.isSample ? 'Sample sale voided.' : 'Stock for these items was put back.' })
      reload()
    } catch (e) {
      toast({ tone: 'error', title: 'Could not void', description: errorMessage(e) })
    }
  }

  return (
    <Page className="max-w-3xl">
      <div className="mb-4 flex items-center gap-2">
        <Link to="/sales" className="hidden items-center gap-1.5 text-sm font-medium text-muted hover:text-text md:inline-flex">
          <ArrowLeft className="size-4" /> Sales history
        </Link>
        <div className="flex-1" />
        {canRefund && (
          <Button
            variant="danger"
            size="sm"
            icon={<Undo2 className="size-4" />}
            onClick={() => {
              setRefundKey((k) => k + 1)
              setRefundOpen(true)
            }}
          >
            Refund
          </Button>
        )}
        <Menu
          label="More options"
          items={[
            {
              label: 'Reprint Order',
              description: 'Order slip: drinks to make, no prices',
              icon: <ClipboardList className="size-4" />,
              onSelect: () => void reprint('order'),
            },
            {
              label: 'Reprint Receipt',
              description: 'Customer receipt with prices',
              icon: <Printer className="size-4" />,
              onSelect: () => void reprint('receipt'),
            },
          ]}
        />
      </div>

      <div className="min-w-0">
        <div className="min-w-0 space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="break-all text-xl font-bold text-text tabular">#{tx.receiptNo}</h1>
                  <Badge tone={tx.status === 'completed' ? 'success' : 'danger'}>{tx.status === 'completed' ? 'Completed' : 'Voided'}</Badge>
                  {refunded > 0 && <Badge tone="warning">{refunded >= tx.total ? 'Refunded' : 'Part refunded'}</Badge>}
                </div>
                <p className="mt-1 text-sm text-muted">{units} items</p>
                {tx.isSample && (
                  <Badge tone="warning" className="mt-2">
                    <FlaskConical className="size-3" /> Sample sale (training)
                  </Badge>
                )}
                {tx.syncedLate && <p className="mt-1 text-xs text-subtle">Recorded offline, uploaded later.</p>}
              </div>
              <div className="flex w-full items-baseline justify-between sm:block sm:w-auto sm:text-right">
                <div className="text-xs text-muted">Total</div>
                <div className="text-3xl font-bold tracking-tight text-brand-ink tabular">{formatRM(tx.total)}</div>
              </div>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { icon: Calendar, label: 'Date', value: formatDate(tx.createdAt) },
                { icon: Clock, label: 'Time', value: formatTime(tx.createdAt) },
                { icon: PayIcon, label: 'Payment', value: PAYMENT_LABELS[tx.paymentMethod] },
                { icon: User, label: 'Cashier', value: tx.cashierName },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="rounded-xl border border-line bg-raised/40 p-3">
                  <dt className="flex items-center gap-1.5 text-[11px] font-medium text-subtle">
                    <Icon className="size-3.5" /> {label}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-text">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {refunds.length > 0 && (
            <Card>
              <CardHeader title="Refunds" subtitle={`${refunds.length} refund${refunds.length === 1 ? '' : 's'} · ${formatRM(refunded)} given back`} />
              <ul className="mt-3 divide-y divide-line border-t border-line">
                {refunds.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-text tabular">
                        {r.refundNo} · {r.method === 'cash' ? 'Cash' : 'QR Pay'}
                      </div>
                      <div className="break-words text-xs text-muted">
                        {formatDate(r.createdAt)} {formatTime(r.createdAt)} · {r.byName} · {r.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                        {r.reason ? ` · ${r.reason}` : ''}
                      </div>
                    </div>
                    <div className="shrink-0 text-sm font-bold text-warning-ink tabular">-{formatRM(r.amount)}</div>
                    <Button size="sm" variant="ghost" aria-label={`Print ${r.refundNo}`} icon={<Printer className="size-4" />} onClick={() => void printRefund(r, { reprint: true })} />
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {tx.status === 'voided' && (
            <Notice tone="warning">This sale was voided. It is not counted in sales totals or reports.</Notice>
          )}

          <Card>
            <CardHeader title="Products purchased" subtitle={`${tx.items.length} product${tx.items.length === 1 ? '' : 's'}`} />
            <ul className="mt-3 divide-y divide-line border-t border-line">
              {tx.items.map((i) => {
                const p = byId.get(i.productId)
                return (
                  <li key={i.productId} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-raised">
                      {p && <ProductImage product={p} className="h-10 w-auto" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-text">{i.name}</div>
                      <div className="text-xs text-muted tabular">
                        {i.quantity} × {formatRM(i.unitPrice)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-text tabular">{formatRM(i.lineTotal)}</div>
                      {(i.refundedQty ?? 0) > 0 && <div className="text-[11px] font-medium text-warning-ink">{i.refundedQty} refunded</div>}
                    </div>
                  </li>
                )
              })}
            </ul>
            <div className="border-t border-line px-4 py-3 sm:px-5">
              <KeyValue label="Subtotal" value={formatRM(tx.subtotal)} />
              <KeyValue label="Discount" value={`-${formatRM(tx.discount)}`} />
              <KeyValue label="Total" value={formatRM(tx.total)} strong />
              {refunded > 0 && (
                <>
                  <KeyValue label="Refunded" value={`-${formatRM(refunded)}`} />
                  <KeyValue label="Net after refunds" value={formatRM(tx.total - refunded)} strong />
                </>
              )}
              {tx.paymentMethod === 'split' && (
                <>
                  <KeyValue label="Paid by QR" value={formatRM(paymentParts(tx).qr ?? 0)} />
                  <KeyValue label="Paid in cash" value={formatRM(paymentParts(tx).cash ?? 0)} />
                </>
              )}
              {(tx.paymentMethod === 'cash' || tx.paymentMethod === 'split') && tx.cashReceived !== undefined && (
                <>
                  <KeyValue label="Cash received" value={formatRM(tx.cashReceived)} />
                  <KeyValue label="Change" value={formatRM(tx.change ?? 0)} />
                </>
              )}
            </div>
          </Card>
        </div>

        {canVoid && (
          <div className="mt-5 text-center">
            <Button variant="ghost" className="text-danger-ink" icon={<Ban className="size-4" />} onClick={() => setConfirmVoid(true)}>
              Void this sale
            </Button>
            <p className="mt-1 text-[11px] text-subtle">
              <b>Refund</b> gives money back for some or all drinks. <b>Void</b> cancels a sale entered by mistake (no refunds yet).
            </p>
          </div>
        )}
        {printer.mode === 'preview' && (
          <p className="mt-4 text-center text-[11px] text-subtle">Printer is in test mode: reprints are shown on screen, nothing is sent to a printer.</p>
        )}
        <Modal
          open={!!testSlip}
          onClose={() => setTestSlip(null)}
          title="Test print only"
          description="The printer is in test mode, so nothing was printed. This is what would print."
          footer={
            <Button variant="secondary" block onClick={() => setTestSlip(null)}>
              Done
            </Button>
          }
        >
          {testSlip && <ReceiptPaper lines={testSlip.lines} paperWidth={printer.paperWidth} label={testSlip.receiptNo} font={testSlip.font} />}
        </Modal>
        <RefundDialog key={refundKey} tx={tx} open={refundOpen} onClose={() => setRefundOpen(false)} onDone={reload} />
        <ConfirmDialog
          open={confirmVoid}
          title={`Void #${tx.receiptNo}?`}
          message="The sale stays in the history marked as voided, but is removed from totals and reports. Stock is put back. This cannot be undone."
          confirmLabel="Void sale"
          onConfirm={() => void doVoid()}
          onClose={() => setConfirmVoid(false)}
        />
      </div>
    </Page>
  )
}
