/**
 * Domain types shared by every screen.
 *
 * All money values are stored in **sen** (1 RM = 100 sen) as whole numbers.
 * That avoids floating-point rounding errors (0.1 + 0.2 !== 0.3) and maps
 * directly to an integer column in the database.
 */

export type Role = 'owner' | 'cashier'

/** 'split' = part cash, part QR in one sale */
export type PaymentMethod = 'cash' | 'qr' | 'card' | 'split'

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
  /** Public URL of the photo in Supabase Storage */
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
  /** Line id (used to choose drinks for a refund). Missing on offline previews. */
  id?: string
  productId: string
  /** Name and price are copied at sale time so later edits never change history */
  name: string
  unitPrice: number
  quantity: number
  lineTotal: number
  /** How many of this line have been refunded */
  refundedQty?: number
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
  /** Split payments only: the part paid by QR. The rest of the total is paid in cash. */
  qrAmount?: number
  /** Cash handed over by the customer (cash and split payments) */
  cashReceived?: number
  change?: number
  cashierId: string | null
  cashierName: string
  status: 'completed' | 'voided'
  /** Sample / training sale — never counted with real sales */
  isSample: boolean
  /** Recorded while offline and uploaded later */
  syncedLate?: boolean
  /** Only on this device, waiting to be uploaded (offline) */
  pending?: boolean
  /** Money given back so far (sen). Net sale = total − refundedTotal. */
  refundedTotal?: number
  refunds?: Refund[]
}

export type RefundMethod = 'cash' | 'qr'

export interface Refund {
  id: string
  refundNo: string
  transactionId: string
  receiptNo: string
  method: RefundMethod
  /** sen, calculated by the database */
  amount: number
  reason?: string
  createdAt: string
  byName: string
  isSample: boolean
  items: { name: string; quantity: number; amount: number }[]
}

export type StockMovementType = 'restock' | 'sale' | 'adjustment' | 'wastage' | 'void' | 'refund'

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

/** Saved separately on each device (the tablet has the printer, the phone doesn't) */
export interface PrinterSettings {
  /** preview = test mode, no printer needed; bluetooth = ESC/POS printer via Web Bluetooth */
  mode: 'preview' | 'bluetooth'
  paperWidth: PaperWidth
  /** Customer receipt after each sale */
  autoPrint: boolean
  /** Order slip (drinks to make) after each sale */
  autoPrintOrder: boolean
  showLogo: boolean
  copies: number
  /** Cut paper after each receipt (printers without a cutter ignore it) */
  cut: boolean
  /** sans = receipt printed as a picture in a sans-serif font; printer = the printer's own font (faster) */
  font: 'sans' | 'printer'
  /** Font for order slips. Printer font sends about 20 times less data, so it prints almost at once. */
  orderFont?: 'sans' | 'printer'
  /** Send a tiny harmless command every minute so the printer does not switch itself off */
  keepAwake?: boolean
  /** The Bluetooth printer chosen on this device, reconnected automatically */
  btDeviceId?: string
  btName?: string
}

export interface Shift {
  id: string
  /** Running number shown on the report (training shifts count separately) */
  shiftNo: number
  isSample: boolean
  status: 'open' | 'closed'
  openedAt: string
  openedByName: string
  /** Cash in the drawer when the shift opened (sen) */
  openingCash: number
  closedAt?: string
  closedByName?: string
  /** Cash counted at closing (sen), if the cashier entered it */
  countedCash?: number
  note?: string
}

/** Close-shift report, calculated by the database from the saved sales */
export interface ShiftReport {
  shift: Shift
  sales: {
    orders: number
    itemsSold: number
    gross: number
    discount: number
    net: number
    voidedOrders: number
    voidedTotal: number
    /** Offline sales uploaded after the shift was closed */
    lateUploads: number
  }
  payments: { method: PaymentMethod; label: string; orders: number; total: number }[]
  items: { name: string; quantity: number; total: number }[]
  cash: {
    opening: number
    cashSales: number
    /** Cash put into the drawer during the shift */
    payIn: number
    /** Cash taken out of the drawer during the shift (e.g. paying a supplier) */
    payOut: number
    /** Refunds given back in cash during the shift */
    cashRefunds: number
    /** opening + cash sales − cash refunds + pay in − pay out */
    expected: number
    counted?: number
    difference?: number
  }
  movements: CashMovement[]
  /** Refunds made during this shift (may be for sales from earlier shifts) */
  refunds: {
    count: number
    total: number
    cash: number
    qr: number
    list: { refundNo: string; receiptNo: string; method: RefundMethod; amount: number; reason?: string; createdAt: string; byName: string }[]
  }
}

/** Pay in / pay out during a shift */
export interface CashMovement {
  id: string
  type: 'pay_in' | 'pay_out'
  /** sen */
  amount: number
  comment?: string
  createdAt: string
  byName: string
}
