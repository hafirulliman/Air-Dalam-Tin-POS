import { memo } from 'react'
import type { Product } from '@/types'
import { ProductImage } from '@/components/brand/DrinkCup'
import { cn } from '@/lib/cn'
import { formatRM } from '@/lib/format'

export const ProductCard = memo(function ProductCard({
  product,
  inCart,
  onAdd,
}: {
  product: Product
  inCart: number
  onAdd: (p: Product) => void
}) {
  const soldOut = product.trackStock && product.stock <= 0
  const low = product.trackStock && !soldOut && product.stock <= product.lowStockThreshold
  return (
    <button
      type="button"
      disabled={soldOut}
      onClick={() => onAdd(product)}
      aria-label={`Add ${product.name}, ${formatRM(product.price)}${inCart ? `, ${inCart} in order` : ''}`}
      className={cn(
        // No transforms or blur here: they made some Android tablets draw garbage behind the cards
        'card relative flex flex-col items-center px-2 pt-4 pb-3 text-center transition-[border-color,background-color] duration-150',
        'hover:border-brand/50 hover:bg-raised active:border-brand active:bg-hover',
        inCart > 0 && 'border-brand/60 bg-brand/[0.06]',
        soldOut && 'opacity-50 hover:border-line hover:bg-card',
      )}
    >
      {inCart > 0 && (
        <span className="absolute top-2 right-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-bold text-white tabular shadow-[0_4px_12px_-4px] shadow-brand">
          {inCart}
        </span>
      )}
      {low && (
        <span className="absolute top-2 left-2 rounded-md bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold text-warning-ink">
          {product.stock} left
        </span>
      )}
      <div className="flex h-24 w-full items-center justify-center sm:h-28">
        <ProductImage product={product} className={cn('h-full w-auto', product.imageUrl && 'aspect-square rounded-xl')} />
      </div>
      <span className="mt-2 line-clamp-2 min-h-[2.5em] text-[13px] leading-tight font-semibold text-text sm:text-sm">{product.name}</span>
      <span className="mt-1 text-sm font-bold text-brand-ink tabular">{soldOut ? 'Sold out' : formatRM(product.price)}</span>
    </button>
  )
})
