import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Package, Receipt, ShoppingBag, TrendingUp, Wallet } from 'lucide-react'
import { Page } from '@/components/layout/AppShell'
import { DonutChart } from '@/components/charts/DonutChart'
import { Sparkline, TrendChart } from '@/components/charts/TrendChart'
import { DateRangeFilter, useRangeFilter } from '@/components/domain/DateRangeFilter'
import { PAYMENT_COLORS } from '@/components/domain/payment'
import { StatCard } from '@/components/domain/StatCard'
import { TopProducts } from '@/components/domain/TopProducts'
import { TransactionRow } from '@/components/domain/TransactionRow'
import { Card, CardHeader } from '@/components/ui/Card'
import { Delta, EmptyState } from '@/components/ui/misc'
import { DataSourceNotice, LoadError, LoadingLine } from '@/components/domain/DataNotices'
import { useSalesWithComparison } from '@/data/useTransactions'
import { changeVsPrevious, filterSales, summarize } from '@/lib/analytics'
import { PAYMENT_LABELS, PAYMENT_ORDER, formatNumber, formatRM } from '@/lib/format'
import { useCurrentUser } from '@/store/session'

export function DashboardPage() {
  const user = useCurrentUser()
  const filter = useRangeFilter('today')
  const { range } = filter
  const { transactions, loading, error, reload, liveIds } = useSalesWithComparison(range)

  const summary = useMemo(() => summarize(transactions, range), [transactions, range])
  const deltas = useMemo(
    () => ({
      revenue: changeVsPrevious(transactions, range, (s) => s.revenue),
      orders: changeVsPrevious(transactions, range, (s) => s.orders),
      units: changeVsPrevious(transactions, range, (s) => s.units),
      avg: changeVsPrevious(transactions, range, (s) => s.averageOrder),
    }),
    [transactions, range],
  )
  const recent = useMemo(() => filterSales(transactions, range).slice(0, 6), [transactions, range])
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  return (
    <Page wide className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">
            {greeting}, {user.name} <span aria-hidden>👋</span>
          </h1>
          <p className="mt-1 text-sm text-muted">Here’s how {range.label.toLowerCase() === 'today' ? 'today is going' : `${range.label} looks`}.</p>
        </div>
      </div>

      <DateRangeFilter {...filter} />

      {/* Only the training-mode warning here; no "try training mode" tip on the dashboard */}
      <DataSourceNotice empty={false} canManage />
      {error && <LoadError message={error} onRetry={reload} />}
      {loading && transactions.length === 0 && <LoadingLine label="Loading sales…" />}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="col-span-2 overflow-hidden p-4 lg:col-span-1">
          <div className="flex items-start justify-between gap-2">
            <div className="flex size-10 items-center justify-center rounded-xl bg-success/15 text-success-ink">
              <TrendingUp className="size-5" />
            </div>
            <Delta value={deltas.revenue} />
          </div>
          <div className="mt-3 flex items-end justify-between gap-3 lg:block">
            <div className="min-w-0">
              <div className="text-2xl font-bold tracking-tight text-text tabular">{formatRM(summary.revenue)}</div>
              <div className="mt-0.5 text-xs font-medium text-muted">Revenue · {range.label}</div>
            </div>
            <div className="w-1/2 max-w-56 lg:mt-2 lg:w-full lg:max-w-none">
              <Sparkline values={summary.trend.map((p) => p.value)} height={44} />
            </div>
          </div>
        </Card>
        <StatCard icon={<Receipt />} label="Transactions" value={formatNumber(summary.orders)} delta={deltas.orders} tone="brand" />
        <StatCard icon={<ShoppingBag />} label="Units sold" value={formatNumber(summary.units)} delta={deltas.units} tone="violet" />
        <StatCard
          icon={<Wallet />}
          label="Average order"
          value={formatRM(summary.averageOrder)}
          delta={deltas.avg}
          tone="warning"
          className="col-span-2 sm:col-span-1 lg:col-span-1"
        />
      </div>

      {/* Trend + payment methods */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Sales trend"
            subtitle={range.bucket === 'hour' ? 'Revenue per hour' : 'Revenue per day'}
            action={<span className="text-sm font-semibold text-text tabular">{formatRM(summary.revenue)}</span>}
          />
          <div className="px-2 pt-3 pb-3 sm:px-4">
            <TrendChart data={summary.trend} ariaLabel={`Sales trend, ${range.label}`} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Payment methods" subtitle={`${formatNumber(summary.orders)} transactions`} />
          <div className="p-4 sm:p-5">
            <DonutChart
              centerLabel="Total"
              centerValue={formatRM(summary.revenue)}
              slices={PAYMENT_ORDER.map((m) => ({
                key: m,
                label: PAYMENT_LABELS[m],
                value: summary.byPayment[m].revenue,
                color: PAYMENT_COLORS[m],
                detail: `${summary.byPayment[m].orders} orders`,
              }))}
            />
          </div>
        </Card>
      </div>

      {/* Products + recent */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Best-selling products"
            subtitle="By units sold"
            action={
              <Link to="/reports" className="inline-flex items-center gap-0.5 text-xs font-semibold text-brand-ink hover:underline">
                Reports <ChevronRight className="size-3.5" />
              </Link>
            }
          />
          <div className="p-2 sm:p-3">
            <TopProducts stats={summary.topProducts} />
          </div>
        </Card>
        <Card className="overflow-hidden">
          <CardHeader
            title="Recent transactions"
            subtitle={range.label}
            action={
              <Link to="/sales" className="inline-flex items-center gap-0.5 text-xs font-semibold text-brand-ink hover:underline">
                See all <ChevronRight className="size-3.5" />
              </Link>
            }
          />
          <div className="mt-2 divide-y divide-line border-t border-line">
            {recent.length === 0 ? (
              <EmptyState icon={<Package />} title="No transactions" description="Completed sales show up here." />
            ) : (
              recent.map((t) => (
                <TransactionRow
                  key={t.id}
                  tx={t}
                  showDate={range.bucket === 'day'}
                  highlight={liveIds.has(t.id)}
                />
              ))
            )}
          </div>
        </Card>
      </div>
    </Page>
  )
}
