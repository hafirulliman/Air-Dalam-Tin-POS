import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Boxes, History, PackageCheck, PackageX, SlidersHorizontal } from 'lucide-react'
import type { Product, StockMovement, StockMovementType } from '@/types'
import { Page } from '@/components/layout/AppShell'
import { ProductImage } from '@/components/brand/DrinkCup'
import { StatCard } from '@/components/domain/StatCard'
import { Badge, type Tone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Field, Input, Select } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { Segmented } from '@/components/ui/Segmented'
import { EmptyState, PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/lib/cn'
import { formatDate, formatNumber, formatTime } from '@/lib/format'
import { adjustStock, useAppData } from '@/store/dataStore'
import { fetchMovements } from '@/data/api'
import { errorMessage } from '@/lib/supabase'
import { onResync } from '@/store/live'
import { StockBadge } from '@/features/products/ProductsPage'

const MOVEMENT_META: Record<StockMovementType, { label: string; tone: Tone }> = {
  restock: { label: 'Restock', tone: 'success' },
  sale: { label: 'Sale', tone: 'brand' },
  adjustment: { label: 'Count', tone: 'violet' },
  wastage: { label: 'Wastage', tone: 'warning' },
  void: { label: 'Void', tone: 'neutral' },
  refund: { label: 'Refund', tone: 'neutral' },
}

type AdjustType = Exclude<StockMovementType, 'sale' | 'void' | 'refund'>

function AdjustDialog({ product, onClose, onSaved }: { product: Product | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)
  const [type, setType] = useState<AdjustType>('restock')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const n = Number(amount)
  const valid = amount !== '' && Number.isInteger(n) && n >= 0 && (type === 'adjustment' || n > 0)
  const after = !product || !valid ? null : type === 'restock' ? product.stock + n : type === 'wastage' ? Math.max(0, product.stock - n) : n

  const close = () => {
    setType('restock')
    setAmount('')
    setNote('')
    onClose()
  }

  return (
    <Modal
      open={!!product}
      onClose={close}
      title="Update stock"
      description={product ? `${product.name} · ${product.stock} in stock now` : undefined}
      size="sm"
      footer={
        <Button
          block
          disabled={!valid}
          loading={saving}
          onClick={async () => {
            if (!product || saving) return
            setSaving(true)
            try {
              const stock = await adjustStock({ productId: product.id, type, amount: n, note: note || undefined })
              toast({ tone: 'success', title: 'Stock updated', description: `${product.name}: ${stock} in stock` })
              onSaved()
              close()
            } catch (e) {
              toast({ tone: 'error', title: 'Stock not updated', description: errorMessage(e) })
            } finally {
              setSaving(false)
            }
          }}
        >
          Save {after !== null ? `· ${after} in stock` : ''}
        </Button>
      }
    >
      <div className="space-y-4 pt-1">
        <Segmented
          className="w-full"
          ariaLabel="Update type"
          value={type}
          onChange={(t) => {
            setType(t)
            setAmount('')
          }}
          options={[
            { value: 'restock', label: 'Add' },
            { value: 'wastage', label: 'Remove' },
            { value: 'adjustment', label: 'Set count' },
          ]}
        />
        <Field
          label={type === 'restock' ? 'Units to add' : type === 'wastage' ? 'Units to remove (spilled, damaged…)' : 'Counted units on hand'}
          htmlFor="adj-amount"
        >
          <Input id="adj-amount" data-autofocus inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} placeholder="0" />
        </Field>
        <Field label="Note (optional)" htmlFor="adj-note">
          <Input id="adj-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Evening batch" maxLength={60} />
        </Field>
      </div>
    </Modal>
  )
}

export function InventoryPage() {
  const products = useAppData((s) => s.products)
  const [movements, setMovements] = useState<StockMovement[]>([])
  const [movementsError, setMovementsError] = useState<string | null>(null)
  const loadMovements = useCallback(() => {
    fetchMovements()
      .then((m) => {
        setMovements(m)
        setMovementsError(null)
      })
      .catch((e) => setMovementsError(errorMessage(e)))
  }, [])
  // Reload when stock changes (a sale on the tablet updates products live)
  const stockKey = products.map((p) => p.stock).join(',')
  useEffect(loadMovements, [loadMovements, stockKey])
  useEffect(() => onResync(loadMovements), [loadMovements])
  const [adjusting, setAdjusting] = useState<Product | null>(null)
  const [historyFor, setHistoryFor] = useState('all')
  const [view, setView] = useState<'all' | 'low'>('all')

  const tracked = useMemo(() => products.filter((p) => p.trackStock && !p.archived).sort((a, b) => a.stock - b.stock), [products])
  const untracked = products.filter((p) => !p.trackStock && !p.archived)
  const low = tracked.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold)
  const out = tracked.filter((p) => p.stock <= 0)
  const units = tracked.reduce((s, p) => s + p.stock, 0)
  const list = view === 'low' ? tracked.filter((p) => p.stock <= p.lowStockThreshold) : tracked
  const byId = new Map(products.map((p) => [p.id, p]))
  const history = movements.filter((m) => historyFor === 'all' || m.productId === historyFor).slice(0, 30)

  return (
    <Page wide className="space-y-5">
      <PageHeader title="Inventory" subtitle="Simple stock levels for the drinks you track. Only real sales reduce stock; training sales don’t." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={<Boxes />} label="Products tracked" value={tracked.length} tone="brand" />
        <StatCard icon={<PackageCheck />} label="Units in stock" value={formatNumber(units)} tone="violet" />
        <StatCard icon={<AlertTriangle />} label="Low stock" value={low.length} tone="warning" />
        <StatCard icon={<PackageX />} label="Out of stock" value={out.length} tone="warning" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader
            title="Stock levels"
            subtitle="Lowest first"
            action={
              <Segmented
                ariaLabel="Show"
                value={view}
                onChange={setView}
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'low', label: `Needs restock (${low.length + out.length})` },
                ]}
              />
            }
          />
          {list.length === 0 ? (
            <EmptyState icon={<PackageCheck />} title="All stocked up" description="Nothing is below its low-stock level." />
          ) : (
            <ul className="mt-3 divide-y divide-line border-t border-line">
              {list.map((p) => {
                const pct = Math.min(100, (p.stock / Math.max(p.lowStockThreshold * 4, 1)) * 100)
                const state = p.stock <= 0 ? 'out' : p.stock <= p.lowStockThreshold ? 'low' : 'ok'
                return (
                  <li key={p.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-raised">
                      <ProductImage product={p} className="h-10 w-auto" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-text">{p.name}</span>
                        <StockBadge product={p} />
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
                          <div
                            className={cn('h-full rounded-full', state === 'ok' ? 'bg-success' : state === 'low' ? 'bg-warning' : 'bg-danger')}
                            style={{ width: `${Math.max(pct, state === 'out' ? 0 : 3)}%` }}
                          />
                        </div>
                        <span className="w-20 shrink-0 text-right text-[11px] text-subtle">alert at {p.lowStockThreshold}</span>
                      </div>
                    </div>
                    <Button size="sm" variant="secondary" icon={<SlidersHorizontal className="size-4" />} onClick={() => setAdjusting(p)}>
                      <span className="hidden sm:inline">Update</span>
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
          {untracked.length > 0 && (
            <p className="border-t border-line px-5 py-3 text-xs text-subtle">
              Not tracked: {untracked.map((p) => p.name).join(', ')}. Turn on “Track stock” in Products to include them.
            </p>
          )}
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Stock movements" subtitle="Latest 30" action={<History className="size-4 text-subtle" />} />
          <div className="px-4 pt-3 sm:px-5">
            <Select value={historyFor} onChange={(e) => setHistoryFor(e.target.value)} aria-label="Filter movements by product">
              <option value="all">All products</option>
              {tracked.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
          {movementsError && <p className="px-5 pt-3 text-xs text-danger-ink">Couldn’t load movements: {movementsError}</p>}
          {history.length === 0 ? (
            <EmptyState icon={<History />} title="No movements yet" />
          ) : (
            <ul className="mt-3 divide-y divide-line border-t border-line">
              {history.map((m) => {
                const meta = MOVEMENT_META[m.type]
                return (
                  <li key={m.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                    <Badge tone={meta.tone} className="w-[70px] justify-center">
                      {meta.label}
                    </Badge>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm text-text">{byId.get(m.productId)?.name ?? 'Deleted product'}</div>
                      <div className="truncate text-[11px] text-subtle">
                        {formatDate(m.createdAt, { day: 'numeric', month: 'short' })}, {formatTime(m.createdAt)} · {m.byName}
                        {m.note ? ` · ${m.note}` : ''}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={cn('text-sm font-bold tabular', m.quantity >= 0 ? 'text-success-ink' : 'text-text')}>
                        {m.quantity > 0 ? '+' : ''}
                        {m.quantity}
                      </div>
                      <div className="text-[11px] text-subtle tabular">→ {m.balanceAfter}</div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>

      <AdjustDialog product={adjusting} onClose={() => setAdjusting(null)} onSaved={loadMovements} />
    </Page>
  )
}
