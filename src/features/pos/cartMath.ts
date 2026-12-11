import type { Discount, Product } from '@/types'

export interface CartLine {
  productId: string
  quantity: number
}

export interface PricedLine extends CartLine {
  product: Product
  lineTotal: number
}

export interface CartTotals {
  lines: PricedLine[]
  itemCount: number
  subtotal: number
  discountAmount: number
  total: number
}

/**
 * Prices a cart from the CURRENT product list. Prices are never trusted from
 * the cart itself — the same rule the database function complete_sale() enforces.
 * Lines whose product no longer exists or is disabled are dropped.
 */
export function priceCart(lines: CartLine[], products: Product[], discount: Discount | null): CartTotals {
  const byId = new Map(products.map((p) => [p.id, p]))
  const priced: PricedLine[] = []
  for (const l of lines) {
    const product = byId.get(l.productId)
    if (!product || !product.active || product.archived || l.quantity <= 0) continue
    priced.push({ ...l, product, lineTotal: product.price * l.quantity })
  }
  const subtotal = priced.reduce((s, l) => s + l.lineTotal, 0)
  const discountAmount = computeDiscount(subtotal, discount)
  return {
    lines: priced,
    itemCount: priced.reduce((s, l) => s + l.quantity, 0),
    subtotal,
    discountAmount,
    total: subtotal - discountAmount,
  }
}

export function computeDiscount(subtotal: number, discount: Discount | null): number {
  if (!discount || discount.value <= 0) return 0
  const raw = discount.type === 'percent' ? Math.round((subtotal * Math.min(discount.value, 100)) / 100) : discount.value
  return Math.max(0, Math.min(raw, subtotal))
}
