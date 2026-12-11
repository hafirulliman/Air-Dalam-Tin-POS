import { ProductImage } from '@/components/brand/DrinkCup'
import { EmptyState } from '@/components/ui/misc'
import type { ProductStat } from '@/lib/analytics'
import { formatNumber, formatRM } from '@/lib/format'
import { useAppData } from '@/store/demoStore'
import { Trophy } from 'lucide-react'

/** Ranked best-sellers with a thin magnitude bar (single series → one colour) */
export function TopProducts({ stats, limit = 5 }: { stats: ProductStat[]; limit?: number }) {
  const products = useAppData((s) => s.products)
  const byId = new Map(products.map((p) => [p.id, p]))
  const rows = stats.slice(0, limit)
  const max = Math.max(1, ...rows.map((r) => r.quantity))

  if (rows.length === 0) {
    return <EmptyState icon={<Trophy />} title="No products sold yet" description="Best-sellers appear here after the first sale." />
  }

  return (
    <ol className="space-y-1">
      {rows.map((r, i) => {
        const p = byId.get(r.productId)
        return (
          <li key={r.productId} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-raised/60">
            <span className="w-4 text-center text-xs font-bold text-subtle tabular">{i + 1}</span>
            <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-raised">
              {p ? <ProductImage product={p} className="size-9" /> : null}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-sm font-medium text-text">{r.name}</span>
                <span className="shrink-0 text-xs font-semibold text-text tabular">{formatNumber(r.quantity)} pcs</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
                  <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${(r.quantity / max) * 100}%` }} />
                </div>
                <span className="w-16 shrink-0 text-right text-[11px] text-muted tabular">{formatRM(r.revenue)}</span>
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
