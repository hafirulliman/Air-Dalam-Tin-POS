import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Calendar, Clock, Printer, ReceiptText, User } from 'lucide-react'
import type { PaperWidth } from '@/types'
import { Page } from '@/components/layout/AppShell'
import { ProductImage } from '@/components/brand/DrinkCup'
import { PAYMENT_ICONS } from '@/components/domain/payment'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Segmented } from '@/components/ui/Segmented'
import { EmptyState, KeyValue } from '@/components/ui/misc'
import { ReceiptPreview } from '@/features/printing/ReceiptPreview'
import { inRange } from '@/lib/analytics'
import { resolveRange } from '@/lib/dates'
import { PAYMENT_LABELS, formatDate, formatRM, formatTime } from '@/lib/format'
import { useAppData } from '@/store/demoStore'
import { useCurrentUser } from '@/store/session'

export function TransactionDetailPage() {
  const { id } = useParams()
  const user = useCurrentUser()
  const tx = useAppData((s) => s.transactions.find((t) => t.id === id))
  const products = useAppData((s) => s.products)
  const business = useAppData((s) => s.business)
  const printer = useAppData((s) => s.printer)
  const [paper, setPaper] = useState<PaperWidth>(printer.paperWidth)

  const allowed = tx && (user.role === 'owner' || inRange(tx, resolveRange('today')))

  if (!tx || !allowed) {
    return (
      <Page>
        <Card>
          <EmptyState
            icon={<ReceiptText />}
            title={tx ? 'Not available' : 'Transaction not found'}
            description={tx ? 'Cashiers can only open today’s transactions.' : 'It may have been removed, or the link is wrong.'}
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

  return (
    <Page className="space-y-5">
      <Link to="/sales" className="hidden items-center gap-1.5 text-sm font-medium text-muted hover:text-text md:inline-flex">
        <ArrowLeft className="size-4" /> Sales history
      </Link>

      <div className="grid gap-5 lg:grid-cols-[1fr_auto]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-text tabular">#{tx.receiptNo}</h1>
                  <Badge tone={tx.status === 'completed' ? 'success' : 'danger'}>{tx.status === 'completed' ? 'Completed' : 'Voided'}</Badge>
                </div>
                <p className="mt-1 text-sm text-muted">{units} items</p>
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
                    <div className="text-sm font-bold text-text tabular">{formatRM(i.lineTotal)}</div>
                  </li>
                )
              })}
            </ul>
            <div className="border-t border-line px-4 py-3 sm:px-5">
              <KeyValue label="Subtotal" value={formatRM(tx.subtotal)} />
              <KeyValue label="Discount" value={`-${formatRM(tx.discount)}`} />
              <KeyValue label="Total" value={formatRM(tx.total)} strong />
              {tx.paymentMethod === 'cash' && tx.cashReceived !== undefined && (
                <>
                  <KeyValue label="Cash received" value={formatRM(tx.cashReceived)} />
                  <KeyValue label="Change" value={formatRM(tx.change ?? 0)} />
                </>
              )}
            </div>
          </Card>
        </div>

        <Card className="h-fit p-5 lg:w-[400px]">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-[15px] font-semibold text-text">Receipt preview</h2>
            <Segmented
              ariaLabel="Paper width"
              value={String(paper) as '58' | '80'}
              onChange={(v) => setPaper(Number(v) as PaperWidth)}
              options={[
                { value: '58', label: '58mm' },
                { value: '80', label: '80mm' },
              ]}
            />
          </div>
          <div className="rounded-2xl bg-panel p-4">
            <ReceiptPreview tx={tx} business={business} paperWidth={paper} showLogo={printer.showLogo} reprint />
          </div>
          <Button variant="secondary" block className="mt-4" icon={<Printer className="size-4" />} disabled>
            Reprint receipt
          </Button>
          <p className="mt-2 text-center text-[11px] text-subtle">Printing is connected in Phase 5.</p>
        </Card>
      </div>
    </Page>
  )
}
