import { useEffect, useMemo, useState } from 'react'
import { netTotal } from '@/lib/analytics'
import { Link } from 'react-router-dom'
import { CloudOff, Download, ReceiptText } from 'lucide-react'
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
import { DataSourceNotice, LoadError, LoadingLine } from '@/components/domain/DataNotices'
import { useTransactions } from '@/data/useTransactions'
import { useOutbox } from '@/store/outbox'
import { useTrainingMode } from '@/store/mode'
import { useToast } from '@/components/ui/Toast'
import { resolveRange } from '@/lib/dates'
import { CHECKOUT_METHODS, PAYMENT_LABELS, formatDate, formatNumber, formatRM } from '@/lib/format'
import { useCurrentUser } from '@/store/session'
import { exportTransactionsCSV } from './salesCsv'

const PAGE_SIZE = 40

export function SalesHistoryPage() {
  const user = useCurrentUser()
  const isOwner = user.role === 'owner'
  const filter = useRangeFilter('today')
  const training = useTrainingMode()
  const outbox = useOutbox()
  const { toast } = useToast()
  const [query, setQuery] = useState('')
  const [payment, setPayment] = useState<'all' | PaymentMethod>('all')
  const [limit, setLimit] = useState(PAGE_SIZE)

  // Search on the server after typing stops for a moment
  const q = query.trim().replace(/^#/, '')
  const [search, setSearch] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setSearch(q), 350)
    return () => clearTimeout(t)
  }, [q])

  // Cashiers only see today's sales (the database enforces this too)
  const range = isOwner ? filter.range : resolveRange('today')
  const { transactions, loading, error, reload, liveIds } = useTransactions(range, { search })
  // Sales taken offline on this device that are still waiting to upload
  const queued = outbox.filter((o) => o.preview.isSample === training)

  const filtered = useMemo(
    // Cash and QR Pay also list split sales, which were paid partly each way
    () => transactions.filter((t) => payment === 'all' || t.paymentMethod === payment || (t.paymentMethod === 'split' && (payment === 'cash' || payment === 'qr'))),
    [transactions, payment],
  )

  const completed = filtered.filter((t) => t.status === 'completed')
  const revenue = completed.reduce((s, t) => s + netTotal(t), 0)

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
      if (t.status === 'completed') g.total += netTotal(t)
    }
    return out
  }, [filtered, limit])

  const exportCsv = () => {
    if (!filtered.length) return
    exportTransactionsCSV(filtered, `${training ? 'sample-' : ''}${search ? `search-${search}` : filter.range.label}`)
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
            ...CHECKOUT_METHODS.map((m) => {
              const Icon = PAYMENT_ICONS[m]
              return { value: m, label: PAYMENT_LABELS[m], icon: <Icon /> }
            }),
          ]}
        />
      </div>

      {!isOwner && <Notice>As a cashier you can view today’s sales only. The owner can see the full history.</Notice>}
      <DataSourceNotice canManage={isOwner} />
      {error && <LoadError message={error} onRetry={reload} />}

      {queued.length > 0 && (
        <Card className="border-warning/40">
          <div className="flex items-start gap-3 p-4">
            <CloudOff className="mt-0.5 size-5 shrink-0 text-warning" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold">
                {queued.length} sale{queued.length > 1 ? 's' : ''} saved on this device, not uploaded yet
              </p>
              <p className="text-muted">
                They are not in the database or the reports until the upload finishes. Keep this device and the app until they upload.
              </p>
              <ul className="mt-2 space-y-1">
                {queued.map((o) => (
                  <li key={o.request.clientRef} className="flex justify-between gap-3 tabular">
                    <span className="truncate">
                      {o.preview.receiptNo} · {formatDate(o.preview.createdAt, { hour: 'numeric', minute: '2-digit' })}
                      {o.state === 'failed' && <span className="ml-2 text-danger">needs attention</span>}
                    </span>
                    <span>{formatRM(o.preview.total)}</span>
                  </li>
                ))}
              </ul>
              <Link to="/sync" className="mt-2 inline-block font-medium text-brand-ink hover:underline">
                Open the upload queue
              </Link>
            </div>
          </div>
        </Card>
      )}

      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
        <span className="text-muted">
          <b className="text-text tabular">{formatNumber(filtered.length)}</b> transactions
          {search ? ' matching your search (all dates)' : isOwner ? ` · ${filter.range.label}` : ' · Today'}
        </span>
        <span className="text-muted">
          Revenue <b className="text-text tabular">{formatRM(revenue)}</b>
        </span>
      </div>

      {loading && transactions.length === 0 ? (
        <LoadingLine />
      ) : filtered.length === 0 ? (
        <Card>
          {isOwner && !search && filter.preset === 'today' ? (
            <EmptyState
              icon={<ReceiptText />}
              title="No sales today yet"
              description={
                training
                  ? 'Sample sales are made between 10am and 10pm, so today may be empty early in the day. Look at earlier days:'
                  : 'Look at earlier days:'
              }
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => filter.setPreset('yesterday')}>
                    Yesterday
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => filter.setPreset('week')}>
                    This week
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => filter.setPreset('month')}>
                    This month
                  </Button>
                </div>
              }
            />
          ) : (
            <EmptyState icon={<ReceiptText />} title="No transactions found" description="Try a different date range, payment method or receipt number." />
          )}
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
                  <TransactionRow key={t.id} tx={t} highlight={liveIds.has(t.id)} />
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
