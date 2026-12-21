/** Converts database rows (snake_case) into app objects (camelCase) and back */
import type { AppUser, BusinessSettings, CashMovement, Category, Refund, RefundMethod, PaymentMethod, Product, Shift, ShiftReport, StockMovement, Transaction } from '@/types'
import type { Database } from '@/types/database'

type Tables = Database['public']['Tables']
export type ProductRow = Tables['products']['Row']
export type CategoryRow = Tables['categories']['Row']
export type ProfileRow = Tables['profiles']['Row']
export type BusinessRow = Tables['business_settings']['Row']
export type RefundRow = Tables['refunds']['Row'] & { refund_items?: Tables['refund_items']['Row'][] }
export type TransactionRow = Tables['transactions']['Row'] & {
  transaction_items?: Tables['transaction_items']['Row'][]
  refunds?: RefundRow[]
}
export type MovementRow = Tables['stock_movements']['Row']
export type ShiftRow = Tables['shifts']['Row']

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
      id: i.id,
      productId: i.product_id ?? '',
      name: i.name,
      unitPrice: i.unit_price,
      quantity: i.quantity,
      lineTotal: i.line_total,
      refundedQty: i.refunded_qty ?? 0,
    })),
    subtotal: r.subtotal,
    discount: r.discount,
    total: r.total,
    paymentMethod: r.payment_method as PaymentMethod,
    qrAmount: r.qr_amount ?? undefined,
    cashReceived: r.cash_received ?? undefined,
    change: r.change_due ?? undefined,
    cashierId: r.cashier_id,
    cashierName: r.cashier_name,
    status: r.status as Transaction['status'],
    isSample: r.is_sample,
    syncedLate: r.synced_late,
    refundedTotal: r.refunded_total ?? 0,
    refunds: (r.refunds ?? []).map(toRefund).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  }
}

export function toRefund(r: RefundRow): Refund {
  return {
    id: r.id,
    refundNo: r.refund_no,
    transactionId: r.transaction_id,
    receiptNo: r.receipt_no,
    method: r.method as RefundMethod,
    amount: r.amount,
    reason: r.reason ?? undefined,
    createdAt: r.created_at,
    byName: r.created_by_name,
    isSample: r.is_sample,
    items: (r.refund_items ?? []).map((i) => ({ name: i.name, quantity: i.quantity, amount: i.amount })),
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

export function toShift(r: ShiftRow): Shift {
  return {
    id: r.id,
    shiftNo: r.shift_no,
    isSample: r.is_sample,
    status: r.status as Shift['status'],
    openedAt: r.opened_at,
    openedByName: r.opened_by_name,
    openingCash: r.opening_cash,
    closedAt: r.closed_at ?? undefined,
    closedByName: r.closed_by_name ?? undefined,
    countedCash: r.counted_cash ?? undefined,
    note: r.note ?? undefined,
  }
}

/** JSON returned by the database functions shift_summary() / close_shift() */
interface ShiftReportJson {
  shift: ShiftRow
  sales: {
    orders: number
    items_sold: number
    gross: number
    discount: number
    net: number
    voided_orders: number
    voided_total: number
    late_uploads: number
  }
  payments: { method: string; label: string; orders: number; total: number }[]
  items: { name: string; quantity: number; total: number }[]
  cash: {
    opening: number
    cash_sales: number
    pay_in: number
    pay_out: number
    cash_refunds?: number
    expected: number
    counted: number | null
    difference: number | null
  }
  movements: { id: string; type: string; amount: number; comment: string | null; created_at: string; created_by_name: string }[]
  refunds?: {
    count: number
    total: number
    cash: number
    qr: number
    list: { refund_no: string; receipt_no: string; method: string; amount: number; reason: string | null; created_at: string; created_by_name: string }[]
  }
}

export function toShiftReport(raw: unknown): ShiftReport {
  const j = raw as ShiftReportJson
  return {
    shift: toShift(j.shift),
    sales: {
      orders: j.sales.orders,
      itemsSold: j.sales.items_sold,
      gross: j.sales.gross,
      discount: j.sales.discount,
      net: j.sales.net,
      voidedOrders: j.sales.voided_orders,
      voidedTotal: j.sales.voided_total,
      lateUploads: j.sales.late_uploads,
    },
    payments: j.payments.map((p) => ({ method: p.method as PaymentMethod, label: p.label, orders: p.orders, total: p.total })),
    items: j.items,
    cash: {
      opening: j.cash.opening,
      cashSales: j.cash.cash_sales,
      payIn: j.cash.pay_in,
      payOut: j.cash.pay_out,
      cashRefunds: j.cash.cash_refunds ?? 0,
      expected: j.cash.expected,
      counted: j.cash.counted ?? undefined,
      difference: j.cash.difference ?? undefined,
    },
    movements: j.movements.map((m) => ({
      id: m.id,
      type: m.type as CashMovement['type'],
      amount: m.amount,
      comment: m.comment ?? undefined,
      createdAt: m.created_at,
      byName: m.created_by_name,
    })),
    // Older databases (before the refunds file was run) have no refunds part
    refunds: {
      count: j.refunds?.count ?? 0,
      total: j.refunds?.total ?? 0,
      cash: j.refunds?.cash ?? 0,
      qr: j.refunds?.qr ?? 0,
      list: (j.refunds?.list ?? []).map((x) => ({
        refundNo: x.refund_no,
        receiptNo: x.receipt_no,
        method: x.method as RefundMethod,
        amount: x.amount,
        reason: x.reason ?? undefined,
        createdAt: x.created_at,
        byName: x.created_by_name,
      })),
    },
  }
}
