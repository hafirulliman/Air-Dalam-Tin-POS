import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FolderTree, PackageSearch, Pencil, Plus } from 'lucide-react'
import type { Product } from '@/types'
import { Page } from '@/components/layout/AppShell'
import { ProductImage } from '@/components/brand/DrinkCup'
import { Badge } from '@/components/ui/Badge'
import { Button, IconButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { SearchInput, Toggle } from '@/components/ui/Field'
import { ChipTabs, Segmented } from '@/components/ui/Segmented'
import { EmptyState, PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/lib/cn'
import { formatRM } from '@/lib/format'
import { setProductActive, useAppData } from '@/store/dataStore'
import { errorMessage } from '@/lib/supabase'
import { ProductFormDialog } from './ProductFormDialog'

type StatusFilter = 'active' | 'disabled' | 'archived' | 'all'

export function StockBadge({ product }: { product: Product }) {
  if (!product.trackStock) return <span className="text-xs text-subtle">Not tracked</span>
  if (product.stock <= 0) return <Badge tone="danger">Out of stock</Badge>
  if (product.stock <= product.lowStockThreshold) return <Badge tone="warning">Low · {product.stock}</Badge>
  return <span className="text-sm font-medium text-text tabular">{product.stock} in stock</span>
}

export function ProductsPage() {
  const products = useAppData((s) => s.products)
  const categories = useAppData((s) => s.categories)
  const { toast } = useToast()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [editing, setEditing] = useState<Product | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)

  const sortedCats = useMemo(() => [...categories].sort((a, b) => a.sortOrder - b.sortOrder), [categories])
  const catName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const order = new Map(sortedCats.map((c, i) => [c.id, i]))
    return products
      .filter((p) => {
        if (status === 'active' && (!p.active || p.archived)) return false
        if (status === 'disabled' && (p.active || p.archived)) return false
        if (status === 'archived' && !p.archived) return false
        if (status === 'all' && p.archived) return false
        if (category !== 'all' && p.categoryId !== category) return false
        return !q || p.name.toLowerCase().includes(q)
      })
      .sort((a, b) => (order.get(a.categoryId) ?? 99) - (order.get(b.categoryId) ?? 99) || a.name.localeCompare(b.name))
  }, [products, sortedCats, query, category, status])

  const counts = {
    live: products.filter((p) => p.active && !p.archived).length,
    archived: products.filter((p) => p.archived).length,
  }

  const openForm = (p: Product | null) => {
    setEditing(p)
    setFormKey((k) => k + 1) // fresh form every time it opens
    setFormOpen(true)
  }

  return (
    <Page className="space-y-5">
      <PageHeader
        title="Products"
        subtitle={`${counts.live} on sale · ${categories.length} categories${counts.archived ? ` · ${counts.archived} archived` : ''}`}
        actions={
          <>
            <Link to="/categories">
              <Button variant="secondary" icon={<FolderTree className="size-4" />}>
                Categories
              </Button>
            </Link>
            <Button icon={<Plus className="size-4" />} onClick={() => openForm(null)}>
              Add product
            </Button>
          </>
        }
      />

      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput value={query} onChange={setQuery} placeholder="Search products" className="sm:w-72" />
          <Segmented
            ariaLabel="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'All' },
              { value: 'active', label: 'On sale' },
              { value: 'disabled', label: 'Disabled' },
              { value: 'archived', label: 'Archived' },
            ]}
          />
        </div>
        <ChipTabs
          size="sm"
          ariaLabel="Category"
          value={category}
          onChange={setCategory}
          options={[{ value: 'all', label: 'All categories' }, ...sortedCats.map((c) => ({ value: c.id, label: c.name }))]}
        />
      </div>

      <Card className="overflow-hidden">
        <div className="hidden grid-cols-[1fr_110px_140px_90px_48px] gap-4 border-b border-line px-5 py-3 text-[11px] font-semibold tracking-wide text-subtle uppercase md:grid">
          <span>Product</span>
          <span className="text-right">Price</span>
          <span>Stock</span>
          <span>On sale</span>
          <span />
        </div>
        {shown.length === 0 ? (
          <EmptyState icon={<PackageSearch />} title="No products here" description="Change the filters or add a new product." />
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((p) => (
              <li
                key={p.id}
                className={cn(
                  'grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5 md:grid-cols-[1fr_110px_140px_90px_48px]',
                  (!p.active || p.archived) && 'bg-panel/40',
                )}
              >
                <button type="button" onClick={() => openForm(p)} className="flex min-w-0 items-center gap-3 text-left">
                  <div className={cn('flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-raised', !p.active && 'opacity-50')}>
                    <ProductImage product={p} className={p.imageUrl ? 'size-full' : 'h-11 w-auto'} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={cn('truncate text-sm font-semibold', p.active ? 'text-text' : 'text-muted')}>{p.name}</span>
                      {p.archived && <Badge>Archived</Badge>}
                    </div>
                    <div className="mt-0.5 text-xs text-muted">
                      {catName.get(p.categoryId) ?? 'Uncategorised'}
                      <span className="md:hidden"> · {formatRM(p.price)}</span>
                    </div>
                    <div className="mt-1 md:hidden">
                      <StockBadge product={p} />
                    </div>
                  </div>
                </button>
                <span className="hidden text-right text-sm font-semibold text-text tabular md:block">{formatRM(p.price)}</span>
                <span className="hidden md:block">
                  <StockBadge product={p} />
                </span>
                <div className="flex items-center gap-2 md:contents">
                  <span className="md:block">
                    <Toggle
                      checked={p.active}
                      disabled={p.archived}
                      onChange={(v) => {
                        setProductActive(p.id, v).then(
                          () => toast({ tone: 'info', title: v ? `${p.name} is on sale` : `${p.name} hidden from POS` }),
                          (e) => toast({ tone: 'error', title: 'Not changed', description: errorMessage(e) }),
                        )
                      }}
                    />
                  </span>
                  <IconButton label={`Edit ${p.name}`} onClick={() => openForm(p)}>
                    <Pencil className="size-4" />
                  </IconButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ProductFormDialog key={formKey} open={formOpen} onClose={() => setFormOpen(false)} product={editing} categories={sortedCats} />
    </Page>
  )
}
