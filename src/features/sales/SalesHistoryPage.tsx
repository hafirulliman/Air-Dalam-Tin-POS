import { useMemo, useState } from 'react'
import { Download, ReceiptText } from 'lucide-react'
import type { PaymentMethod } from '@/types'
import { Page } from '@/components/layout/AppShell'
import { DateRangeFilter, useRangeFilter } from '@/components/domain/DateRangeFilter'
import { PAYMENT_ICONS } from '@/components/domain/payment'
import { TransactionRow } from '@/components/domain/TransactionRow'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { SearchInput } from '@/components/ui/Field'
import { ChipTabs } from '@/components/ui/Segmented'
import { EmptyState, Notice, PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { inRange } from '@/lib/analytics'
import { resolveRange } from '@/lib/dates'
import { PAYMENT_LABELS, PAYMENT_ORDER, formatDate, formatNumber, formatRM } from '@/lib/format'
import { APP_STARTED_AT, useAppData } from '@/store/demoStore'
import { useCurrentUser } from '@/store/session'
import { exportTransactionsCSV } from './salesCsv'

const PAGE_SIZE = 40

export function SalesHistoryPage() {
  const user = useCurrentUser()
  const isOwner = user.role === 'owner'
  const transactions = useAppData((s) => s.transactions)
  const filter = useRangeFilter('today')
  const { toast } = useToast()
  const [query, setQuery] = useState('')
  const [payment, setPayment] = useState<'all' | PaymentMethod>('all')
  const [limit, setLimit] = useState(PAGE_SIZE)

  // Cashiers may only see today's sales
  const permitted = useMemo(
    () => (isOwner ? transactions : transactions.filter((t) => inRange(t, resolveRange('today')))),
    [transactions, isOwner],
  )

  const q = query.trim().toLowerCase().replace(/^#/, '')
  const filtered = useMemo(
    () =>
      permitted.filter(
        (t) =>
          // A receipt search looks across all dates you are allowed to see
          (q ? t.receiptNo.toLowerCase().includes(q) : !isOwner || inRange(t, filter.range)) &&
          (payment === 'all' || t.paymentMethod === payment),
      ),
    [permitted, q, isOwner, filter.range, payment],
  )

  const completed = filtered.filter((t) => t.status === 'completed')
  const revenue = completed.reduce((s, t) => s + t.total, 0)

  // Group the visible page by day
  const groups = useMemo(() => {
    const out: { key: string; label: string; total: number; items: typeof filtered }[] = []
    for (const t of filtered.slice(0, limit)) {
      const key = new Date(t.createdAt).toDateString()
      let g = out[out.length - 1]
      if (!g || g.key !== key) {
        g = { key, label: formatDate(t.createdAt, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }), total: 0, items: [] }
        out.push(g)
      }
      g.items.push(t)
      if (t.status === 'completed') g.total += t.total
    }
    return out
  }, [filtered, limit])

  const exportCsv = () => {
    if (!filtered.length) return
    exportTransactionsCSV(filtered, q ? `search-${q}` : filter.range.label)
    toast({ tone: 'success', title: 'CSV downloaded', description: `${formatNumber(filtered.length)} transactions exported.` })
  }

  return (
    <Page className="space-y-5">
      <PageHeader
        title="Sales History"
        subtitle={isOwner ? 'Every transaction, searchable and exportable.' : 'Today’s transactions on this POS.'}
        actions={
          isOwner && (
            <Button variant="secondary" icon={<Download className="size-4" />} onClick={exportCsv} disabled={!filtered.length}>
              Export CSV
            </Button>
          )
        }
      />

      <div className="space-y-3">
        <SearchInput
          value={query}
          onChange={(v) => {
            setQuery(v)
            setLimit(PAGE_SIZE)
          }}
          placeholder="Search receipt number, e.g. 001086"
          className="max-w-md"
        />
        {isOwner && !q && <DateRangeFilter {...filter} />}
        <ChipTabs
          size="sm"
          ariaLabel="Payment method"
          value={payment}
          onChange={(v) => {
            setPayment(v)
            setLimit(PAGE_SIZE)
          }}
          options={[
            { value: 'all', label: 'All payments' },
            ...PAYMENT_ORDER.map((m) => {
              const Icon = PAYMENT_ICONS[m]
              return { value: m, label: PAYMENT_LABELS[m], icon: <Icon /> }
            }),
          ]}
        />
      </div>

      {!isOwner && <Notice>As a cashier you can view today’s sales only. The owner can see the full history.</Notice>}

      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
        <span className="text-muted">
          <b className="text-text tabular">{formatNumber(filtered.length)}</b> transactions
          {q ? ' matching your search (all dates)' : isOwner ? ` · ${filter.range.label}` : ' · Today'}
        </span>
        <span className="text-muted">
          Revenue <b className="text-text tabular">{formatRM(revenue)}</b>
        </span>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState icon={<ReceiptText />} title="No transactions found" description="Try a different date range, payment method or receipt number." />
        </Card>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <section key={g.key}>
              <div className="mb-2 flex items-baseline justify-between px-1">
                <h2 className="text-xs font-semibold tracking-wide text-muted uppercase">{g.label}</h2>
                <span className="text-xs text-subtle tabular">{formatRM(g.total)}</span>
              </div>
              <Card className="divide-y divide-line overflow-hidden">
                {g.items.map((t) => (
                  <TransactionRow key={t.id} tx={t} highlight={new Date(t.createdAt).getTime() > APP_STARTED_AT} />
                ))}
              </Card>
            </section>
          ))}
          {filtered.length > limit && (
            <div className="flex justify-center pt-2">
              <Button variant="secondary" onClick={() => setLimit((l) => l + PAGE_SIZE)}>
                Show more ({formatNumber(filtered.length - limit)} remaining)
              </Button>
            </div>
          )}
        </div>
      )}
    </Page>
  )
}
