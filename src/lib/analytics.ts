import type { Category, PaymentMethod, Product, Transaction } from '@/types'
import { addDays, previousRange, type DateRange } from './dates'
import { PAYMENT_ORDER } from './format'

export interface ProductStat {
  productId: string
  name: string
  quantity: number
  revenue: number
}

export interface TrendPoint {
  /** Bucket start */
  at: Date
  label: string
  value: number
  orders: number
}

export interface SalesSummary {
  revenue: number
  orders: number
  units: number
  averageOrder: number
  discount: number
  byPayment: Record<PaymentMethod, { revenue: number; orders: number }>
  topProducts: ProductStat[]
  trend: TrendPoint[]
}

export function inRange(t: Transaction, range: { start: Date; end: Date }): boolean {
  const at = new Date(t.createdAt).getTime()
  return at >= range.start.getTime() && at < range.end.getTime()
}

/** Completed (non-voided) sales inside a range */
export function filterSales(transactions: Transaction[], range: { start: Date; end: Date }): Transaction[] {
  return transactions.filter((t) => t.status === 'completed' && inRange(t, range))
}

export function summarize(transactions: Transaction[], range: DateRange, now = new Date()): SalesSummary {
  const sales = filterSales(transactions, range)
  const byPayment = Object.fromEntries(PAYMENT_ORDER.map((m) => [m, { revenue: 0, orders: 0 }])) as SalesSummary['byPayment']
  const products = new Map<string, ProductStat>()
  let revenue = 0
  let units = 0
  let discount = 0

  for (const t of sales) {
    revenue += t.total
    discount += t.discount
    byPayment[t.paymentMethod].revenue += t.total
    byPayment[t.paymentMethod].orders += 1
    for (const i of t.items) {
      units += i.quantity
      const stat = products.get(i.productId) ?? { productId: i.productId, name: i.name, quantity: 0, revenue: 0 }
      stat.quantity += i.quantity
      stat.revenue += i.lineTotal
      products.set(i.productId, stat)
    }
  }

  return {
    revenue,
    orders: sales.length,
    units,
    averageOrder: sales.length ? Math.round(revenue / sales.length) : 0,
    discount,
    byPayment,
    topProducts: [...products.values()].sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue),
    trend: buildTrend(sales, range, now),
  }
}

function buildTrend(sales: Transaction[], range: DateRange, now: Date): TrendPoint[] {
  const points: TrendPoint[] = []
  if (range.bucket === 'hour') {
    // Show trading hours only (9am – 11pm) so the chart is not mostly empty
    for (let h = 9; h <= 22; h++) {
      const at = new Date(range.start)
      at.setHours(h, 0, 0, 0)
      if (at > now) break
      points.push({ at, label: formatHour(h), value: 0, orders: 0 })
    }
    for (const t of sales) {
      const h = new Date(t.createdAt).getHours()
      const p = points[h - 9]
      if (p) {
        p.value += t.total
        p.orders += 1
      }
    }
  } else {
    for (let d = new Date(range.start); d < range.end && d <= now; d = addDays(d, 1)) {
      points.push({
        at: new Date(d),
        label: d.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' }),
        value: 0,
        orders: 0,
      })
    }
    const first = range.start.getTime()
    for (const t of sales) {
      const idx = Math.floor((new Date(t.createdAt).getTime() - first) / 86400000)
      const p = points[idx]
      if (p) {
        p.value += t.total
        p.orders += 1
      }
    }
  }
  return points
}

export function formatHour(h: number): string {
  if (h === 0) return '12am'
  if (h === 12) return '12pm'
  return h < 12 ? `${h}am` : `${h - 12}pm`
}

/** Ratio change vs the previous comparable period; null when there is nothing to compare */
export function changeVsPrevious(
  transactions: Transaction[],
  range: DateRange,
  pick: (s: { revenue: number; orders: number; units: number; averageOrder: number }) => number,
  now = new Date(),
): number | null {
  const current = filterSales(transactions, { start: range.start, end: new Date(Math.min(range.end.getTime(), now.getTime())) })
  const prev = filterSales(transactions, previousRange(range, now))
  const quick = (list: Transaction[]) => {
    const revenue = list.reduce((s, t) => s + t.total, 0)
    const units = list.reduce((s, t) => s + t.items.reduce((a, i) => a + i.quantity, 0), 0)
    return { revenue, orders: list.length, units, averageOrder: list.length ? revenue / list.length : 0 }
  }
  const a = pick(quick(current))
  const b = pick(quick(prev))
  if (!b) return null
  return (a - b) / b
}

export interface HourStat {
  hour: number
  label: string
  revenue: number
  orders: number
}

export function salesByHour(sales: Transaction[]): HourStat[] {
  const out: HourStat[] = []
  for (let h = 9; h <= 22; h++) out.push({ hour: h, label: formatHour(h), revenue: 0, orders: 0 })
  for (const t of sales) {
    const s = out[new Date(t.createdAt).getHours() - 9]
    if (s) {
      s.revenue += t.total
      s.orders += 1
    }
  }
  return out
}

export interface CategoryStat {
  categoryId: string
  name: string
  quantity: number
  revenue: number
}

export function salesByCategory(sales: Transaction[], products: Product[], categories: Category[]): CategoryStat[] {
  const productCat = new Map(products.map((p) => [p.id, p.categoryId]))
  const stats = new Map<string, CategoryStat>(
    categories.map((c) => [c.id, { categoryId: c.id, name: c.name, quantity: 0, revenue: 0 }]),
  )
  for (const t of sales) {
    for (const i of t.items) {
      const stat = stats.get(productCat.get(i.productId) ?? '')
      if (stat) {
        stat.quantity += i.quantity
        stat.revenue += i.lineTotal
      }
    }
  }
  return [...stats.values()].sort((a, b) => b.revenue - a.revenue)
}
