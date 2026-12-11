import { useMemo } from 'react'
import { Download, Receipt, ShoppingBag, TrendingUp, Wallet } from 'lucide-react'
import { Page } from '@/components/layout/AppShell'
import { ColumnChart } from '@/components/charts/ColumnChart'
import { DonutChart } from '@/components/charts/DonutChart'
import { TrendChart } from '@/components/charts/TrendChart'
import { DateRangeFilter, useRangeFilter } from '@/components/domain/DateRangeFilter'
import { PAYMENT_COLORS } from '@/components/domain/payment'
import { StatCard } from '@/components/domain/StatCard'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { changeVsPrevious, filterSales, salesByCategory, salesByHour, summarize } from '@/lib/analytics'
import { downloadCSV, toCSV } from '@/lib/csv'
import { PAYMENT_LABELS, PAYMENT_ORDER, formatNumber, formatPercent, formatRM } from '@/lib/format'
import { useAppData } from '@/store/dataStore'
import { DataSourceNotice, LoadError, LoadingLine } from '@/components/domain/DataNotices'
import { useSalesWithComparison } from '@/data/useTransactions'

export function ReportsPage() {
  const products = useAppData((s) => s.products)
  const categories = useAppData((s) => s.categories)
  const filter = useRangeFilter('week')
  const { range } = filter
  const { transactions, loading, error, reload } = useSalesWithComparison(range)
  const { toast } = useToast()

  const summary = useMemo(() => summarize(transactions, range), [transactions, range])
  const sales = useMemo(() => filterSales(transactions, range), [transactions, range])
  const hours = useMemo(() => salesByHour(sales), [sales])
  const cats = useMemo(() => salesByCategory(sales, products, categories), [sales, products, categories])
  const delta = (pick: Parameters<typeof changeVsPrevious>[2]) => changeVsPrevious(transactions, range, pick)
  const peak = hours.reduce((best, h) => (h.revenue > best.revenue ? h : best), hours[0])
  const maxCat = Math.max(1, ...cats.map((c) => c.revenue))

  const exportProducts = () => {
    const csv = toCSV(
      ['Product', 'Units sold', 'Revenue (RM)', 'Share of revenue'],
      summary.topProducts.map((p) => [p.name, p.quantity, (p.revenue / 100).toFixed(2), summary.revenue ? formatPercent(p.revenue / summary.revenue, 1) : '0%']),
    )
    downloadCSV(`air-dalam-tin-product-sales-${range.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`, csv)
    toast({ tone: 'success', title: 'CSV downloaded' })
  }

  return (
    <Page wide className="space-y-5">
      <PageHeader
        title="Sales Reports"
        subtitle={`${range.label} · ${range.start.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' })} – ${new Date(Math.min(range.end.getTime() - 1, Date.now())).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' })}`}
        actions={
          <Button variant="secondary" icon={<Download className="size-4" />} onClick={exportProducts} disabled={!summary.orders}>
            Export product sales
          </Button>
        }
      />
      <DateRangeFilter {...filter} />
      <DataSourceNotice empty={!loading && !error && summary.orders === 0} canManage />
      {error && <LoadError message={error} onRetry={reload} />}
      {loading && transactions.length === 0 && <LoadingLine label="Loading sales…" />}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={<TrendingUp />} label="Total sales" value={formatRM(summary.revenue)} delta={delta((s) => s.revenue)} tone="success" />
        <StatCard icon={<Receipt />} label="Total orders" value={formatNumber(summary.orders)} delta={delta((s) => s.orders)} tone="brand" />
        <StatCard icon={<Wallet />} label="Avg. order" value={formatRM(summary.averageOrder)} delta={delta((s) => s.averageOrder)} tone="violet" />
        <StatCard icon={<ShoppingBag />} label="Units sold" value={formatNumber(summary.units)} delta={delta((s) => s.units)} tone="warning" />
      </div>

      <Card>
        <CardHeader title="Sales trend" subtitle={range.bucket === 'hour' ? 'Revenue per hour' : 'Revenue per day'} />
        <div className="px-2 pt-3 pb-3 sm:px-4">
          <TrendChart data={summary.trend} height={260} ariaLabel={`Sales trend, ${range.label}`} />
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Busiest hours"
            subtitle={peak && peak.revenue > 0 ? `Peak: ${peak.label} · ${formatRM(peak.revenue)}` : 'Revenue by hour of day'}
          />
          <div className="px-2 pt-3 pb-3 sm:px-4">
            <ColumnChart data={hours.map((h) => ({ label: h.label, value: h.revenue, orders: h.orders }))} ariaLabel="Revenue by hour of day" />
          </div>
        </Card>
        <Card>
          <CardHeader title="Payment methods" subtitle={`Discounts given: ${formatRM(summary.discount)}`} />
          <div className="p-4 sm:p-5">
            <DonutChart
              centerLabel="Total"
              centerValue={formatRM(summary.revenue)}
              size={164}
              slices={PAYMENT_ORDER.map((m) => ({
                key: m,
                label: PAYMENT_LABELS[m],
                value: summary.byPayment[m].revenue,
                color: PAYMENT_COLORS[m],
                detail: `${formatNumber(summary.byPayment[m].orders)} orders`,
              }))}
            />
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader title="Product performance" subtitle="All products sold in this period" />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="border-y border-line text-[11px] font-semibold tracking-wide text-subtle uppercase">
                  <th className="px-5 py-2.5 text-left">#</th>
                  <th className="px-2 py-2.5 text-left">Product</th>
                  <th className="px-2 py-2.5 text-right">Units</th>
                  <th className="px-2 py-2.5 text-right">Revenue</th>
                  <th className="px-5 py-2.5 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {summary.topProducts.map((p, i) => (
                  <tr key={p.productId} className="hover:bg-raised/50">
                    <td className="px-5 py-2.5 text-subtle tabular">{i + 1}</td>
                    <td className="px-2 py-2.5 font-medium text-text">{p.name}</td>
                    <td className="px-2 py-2.5 text-right text-text tabular">{formatNumber(p.quantity)}</td>
                    <td className="px-2 py-2.5 text-right text-text tabular">{formatRM(p.revenue)}</td>
                    <td className="px-5 py-2.5 text-right text-muted tabular">{summary.revenue ? formatPercent(p.revenue / summary.revenue, 1) : '–'}</td>
                  </tr>
                ))}
                {summary.topProducts.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-xs text-subtle">
                      No sales in this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
        <Card>
          <CardHeader title="Sales by category" subtitle="Revenue" />
          <ul className="space-y-3 p-4 sm:p-5">
            {cats.map((c) => (
              <li key={c.categoryId}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="text-text">{c.name}</span>
                  <span className="text-xs text-muted tabular">
                    {formatNumber(c.quantity)} pcs · <span className="font-semibold text-text">{formatRM(c.revenue)}</span>
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-raised">
                  <div className="h-full rounded-full bg-violet transition-[width] duration-500" style={{ width: `${(c.revenue / maxCat) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </Page>
  )
}
