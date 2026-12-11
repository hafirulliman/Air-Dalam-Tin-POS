/**
 * Domain types shared by every screen.
 *
 * All money values are stored in **sen** (1 RM = 100 sen) as whole numbers.
 * That avoids floating-point rounding errors (0.1 + 0.2 !== 0.3) and maps
 * directly to an integer column in the Phase 2 database.
 */

export type Role = 'owner' | 'cashier'

export type PaymentMethod = 'cash' | 'qr' | 'card'

export interface AppUser {
  id: string
  name: string
  email: string
  role: Role
  active: boolean
}

export interface Category {
  id: string
  name: string
  sortOrder: number
  active: boolean
}

export interface Product {
  id: string
  name: string
  categoryId: string
  /** Price in sen */
  price: number
  /** Liquid colour used by the drink illustration when no photo is uploaded */
  tint: string
  /** Optional topping colour (foam / cloud) for the illustration */
  topping?: string
  /** Uploaded photo (object URL in Phase 1, storage URL from Phase 2) */
  imageUrl?: string
  /** Shown on the POS and can be sold */
  active: boolean
  /** Hidden everywhere except history; used instead of deleting sold products */
  archived: boolean
  trackStock: boolean
  stock: number
  lowStockThreshold: number
  createdAt: string
}

export interface TransactionItem {
  productId: string
  /** Name and price are copied at sale time so later edits never change history */
  name: string
  unitPrice: number
  quantity: number
  lineTotal: number
}

export type DiscountType = 'amount' | 'percent'

export interface Discount {
  type: DiscountType
  /** sen when type = amount, whole percent (0–100) when type = percent */
  value: number
}

export interface Transaction {
  id: string
  receiptNo: string
  createdAt: string
  items: TransactionItem[]
  subtotal: number
  discount: number
  total: number
  paymentMethod: PaymentMethod
  /** Cash handed over by the customer (cash payments only) */
  cashReceived?: number
  change?: number
  cashierId: string
  cashierName: string
  status: 'completed' | 'voided'
}

export type StockMovementType = 'restock' | 'sale' | 'adjustment' | 'wastage'

export interface StockMovement {
  id: string
  productId: string
  type: StockMovementType
  /** Positive adds stock, negative removes it */
  quantity: number
  balanceAfter: number
  note?: string
  createdAt: string
  byName: string
}

export interface BusinessSettings {
  name: string
  tagline: string
  address: string
  phone: string
  receiptPrefix: string
  receiptFooter: string
  defaultLowStock: number
}

export type PaperWidth = 58 | 80

export interface PrinterSettings {
  paperWidth: PaperWidth
  autoPrint: boolean
  showLogo: boolean
  copies: number
  deviceName?: string
}
