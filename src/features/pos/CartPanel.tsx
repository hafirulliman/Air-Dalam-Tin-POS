import { useState } from 'react'
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react'
import { ProductImage } from '@/components/brand/DrinkCup'
import { Button, IconButton } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/misc'
import { cn } from '@/lib/cn'
import { formatRM, formatTime } from '@/lib/format'
import { useCart } from '@/store/cart'
import type { CartTotals } from './cartMath'

export function CartPanel({
  totals,
  onPay,
  onDiscount,
  onIncrease,
  className,
  surface = 'bg-panel',
}: {
  totals: CartTotals
  onPay: () => void
  onDiscount: () => void
  onIncrease: (productId: string) => void
  className?: string
  /** Solid background of the scrolling list, matching where the panel sits */
  surface?: 'bg-panel' | 'bg-card'
}) {
  const cart = useCart()
  const [confirmClear, setConfirmClear] = useState(false)
  const empty = totals.lines.length === 0

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <div className="flex items-center justify-between gap-2 px-5 pt-5 pb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-text">Current Order</h2>
          {totals.itemCount > 0 && (
            <span className="rounded-full bg-brand/15 px-2 py-0.5 text-xs font-bold text-brand-ink tabular">{totals.itemCount}</span>
          )}
        </div>
        <IconButton label="Clear order" variant="danger" disabled={empty} onClick={() => setConfirmClear(true)}>
          <Trash2 className="size-5" />
        </IconButton>
      </div>

      {/* Solid background: a see-through scroll area showed garbage lines on some Android tablets */}
      <div className={cn('scrollbar-thin min-h-0 flex-1 overflow-y-auto px-3', surface)}>
        {empty ? (
          <EmptyState
            className="h-full"
            icon={<ShoppingBag />}
            title="No items yet"
            description="Tap a drink to add it to this order."
          />
        ) : (
          <ul className="space-y-2 pb-2">
            {totals.lines.map((l) => (
              <li key={l.productId} className="flex items-center gap-3 rounded-2xl border border-line bg-[#151d2d] p-2.5">
                <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-panel">
                  <ProductImage product={l.product} className="h-11 w-auto" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-text">{l.product.name}</span>
                    <span className="shrink-0 text-sm font-bold text-text tabular">{formatRM(l.lineTotal)}</span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="text-xs text-muted tabular">{formatRM(l.product.price)} each</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={l.quantity === 1 ? `Remove ${l.product.name}` : `Decrease ${l.product.name}`}
                        onClick={() => cart.setQuantity(l.productId, l.quantity - 1)}
                        className="flex size-8 items-center justify-center rounded-lg border border-line bg-panel text-muted hover:text-text"
                      >
                        {l.quantity === 1 ? <X className="size-4" /> : <Minus className="size-4" />}
                      </button>
                      <span className="w-7 text-center text-sm font-bold text-text tabular" aria-live="polite">
                        {l.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase ${l.product.name}`}
                        onClick={() => onIncrease(l.productId)}
                        className="flex size-8 items-center justify-center rounded-lg bg-brand/15 text-brand-ink hover:bg-brand/25"
                      >
                        <Plus className="size-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-line px-5 pt-4 pb-5">
        <div className="space-y-1.5 text-sm">
          <div className="flex justify-between text-muted">
            <span>Subtotal</span>
            <span className="text-text tabular">{formatRM(totals.subtotal)}</span>
          </div>
          <div className="flex items-center justify-between text-muted">
            <button
              type="button"
              onClick={onDiscount}
              disabled={empty}
              className="-ml-1 inline-flex items-center gap-1.5 rounded-lg px-1 py-0.5 text-brand-ink hover:bg-brand/10 disabled:text-muted disabled:hover:bg-transparent"
            >
              <Tag className="size-3.5" />
              {cart.discount ? `Discount${cart.discount.type === 'percent' ? ` (${cart.discount.value}%)` : ''}` : 'Add discount'}
            </button>
            <span className="text-text tabular">-{formatRM(totals.discountAmount)}</span>
          </div>
        </div>
        <div className="mt-3 flex items-baseline justify-between">
          <span className="text-lg font-semibold text-text">Total</span>
          <span className="text-3xl font-bold tracking-tight text-brand-ink tabular">{formatRM(totals.total)}</span>
        </div>
        <Button size="xl" block className="mt-4" disabled={empty} onClick={onPay}>
          Pay Now
        </Button>
        {!empty && cart.updatedAt && (
          <p className="mt-2.5 text-center text-[11px] text-subtle">
            Order saved on this device · {formatTime(cart.updatedAt)}
          </p>
        )}
      </div>

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear this order?"
        message="All items and the discount will be removed from the current order."
        confirmLabel="Clear order"
        onConfirm={cart.clear}
      />
    </div>
  )
}
