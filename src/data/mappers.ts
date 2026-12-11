/** Converts database rows (snake_case) into app objects (camelCase) and back */
import type { AppUser, BusinessSettings, Category, PaymentMethod, Product, StockMovement, Transaction } from '@/types'
import type { Database } from '@/types/database'

type Tables = Database['public']['Tables']
export type ProductRow = Tables['products']['Row']
export type CategoryRow = Tables['categories']['Row']
export type ProfileRow = Tables['profiles']['Row']
export type BusinessRow = Tables['business_settings']['Row']
export type TransactionRow = Tables['transactions']['Row'] & {
  transaction_items?: Tables['transaction_items']['Row'][]
}
export type MovementRow = Tables['stock_movements']['Row']

export function toProduct(r: ProductRow): Product {
  return {
    id: r.id,
    name: r.name,
    categoryId: r.category_id,
    price: r.price,
    tint: r.tint,
    topping: r.topping ?? undefined,
    imageUrl: r.image_url ?? undefined,
    active: r.active,
    archived: r.archived,
    trackStock: r.track_stock,
    stock: r.stock,
    lowStockThreshold: r.low_stock_threshold,
    createdAt: r.created_at,
  }
}

export function fromProduct(p: Omit<Product, 'id' | 'createdAt'>): Tables['products']['Insert'] {
  return {
    name: p.name,
    category_id: p.categoryId,
    price: p.price,
    tint: p.tint,
    topping: p.topping ?? null,
    image_url: p.imageUrl ?? null,
    active: p.active,
    archived: p.archived,
    track_stock: p.trackStock,
    stock: p.stock,
    low_stock_threshold: p.lowStockThreshold,
  }
}

export function toCategory(r: CategoryRow): Category {
  return { id: r.id, name: r.name, sortOrder: r.sort_order, active: r.active }
}

export function toUser(r: ProfileRow): AppUser {
  return { id: r.id, name: r.full_name || r.email, email: r.email, role: r.role as AppUser['role'], active: r.active }
}

export function toBusiness(r: BusinessRow): BusinessSettings {
  return {
    name: r.name,
    tagline: r.tagline,
    address: r.address,
    phone: r.phone,
    receiptPrefix: r.receipt_prefix,
    receiptFooter: r.receipt_footer,
    defaultLowStock: r.default_low_stock,
  }
}

export function fromBusiness(b: Partial<BusinessSettings>): Tables['business_settings']['Update'] {
  const out: Tables['business_settings']['Update'] = {}
  if (b.name !== undefined) out.name = b.name
  if (b.tagline !== undefined) out.tagline = b.tagline
  if (b.address !== undefined) out.address = b.address
  if (b.phone !== undefined) out.phone = b.phone
  if (b.receiptPrefix !== undefined) out.receipt_prefix = b.receiptPrefix
  if (b.receiptFooter !== undefined) out.receipt_footer = b.receiptFooter
  if (b.defaultLowStock !== undefined) out.default_low_stock = b.defaultLowStock
  return out
}

export function toTransaction(r: TransactionRow): Transaction {
  return {
    id: r.id,
    receiptNo: r.receipt_no,
    createdAt: r.created_at,
    items: (r.transaction_items ?? []).map((i) => ({
      productId: i.product_id ?? '',
      name: i.name,
      unitPrice: i.unit_price,
      quantity: i.quantity,
      lineTotal: i.line_total,
    })),
    subtotal: r.subtotal,
    discount: r.discount,
    total: r.total,
    paymentMethod: r.payment_method as PaymentMethod,
    cashReceived: r.cash_received ?? undefined,
    change: r.change_due ?? undefined,
    cashierId: r.cashier_id,
    cashierName: r.cashier_name,
    status: r.status as Transaction['status'],
    isSample: r.is_sample,
    syncedLate: r.synced_late,
  }
}

export function toMovement(r: MovementRow): StockMovement {
  return {
    id: r.id,
    productId: r.product_id,
    type: r.type as StockMovement['type'],
    quantity: r.quantity,
    balanceAfter: r.balance_after,
    note: r.note ?? undefined,
    createdAt: r.created_at,
    byName: r.created_by_name,
  }
}
