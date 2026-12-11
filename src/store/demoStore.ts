/**
 * PHASE 1 DEMO STORE — in-memory only.
 *
 * Holds the sample catalogue, sales and settings while you try the app.
 * Changes (new sales, edited products …) last until the page is reloaded,
 * and they are NOT shared between devices.
 *
 * Phase 2 replaces the inside of these actions with Supabase calls; the
 * screens keep calling the same functions, so they don't need rewriting.
 */
import { useSyncExternalStore } from 'react'
import type {
  AppUser,
  BusinessSettings,
  Category,
  Discount,
  PaymentMethod,
  PrinterSettings,
  Product,
  StockMovement,
  StockMovementType,
  Transaction,
} from '@/types'
import {
  SAMPLE_BUSINESS,
  SAMPLE_CATEGORIES,
  SAMPLE_PRINTER,
  SAMPLE_PRODUCTS,
  SAMPLE_USERS,
  formatReceiptNo,
  generateSampleMovements,
  generateSampleTransactions,
} from '@/data/sampleData'
import { priceCart, type CartLine } from '@/features/pos/cartMath'

export interface AppDataState {
  users: AppUser[]
  categories: Category[]
  products: Product[]
  transactions: Transaction[]
  movements: StockMovement[]
  business: BusinessSettings
  printer: PrinterSettings
  /** Client-generated ids already processed — duplicate-submission protection */
  processedRefs: Record<string, string>
}

function createInitialState(): AppDataState {
  const now = new Date()
  return {
    users: SAMPLE_USERS,
    categories: SAMPLE_CATEGORIES,
    products: SAMPLE_PRODUCTS,
    transactions: generateSampleTransactions(now),
    movements: generateSampleMovements(SAMPLE_PRODUCTS, now),
    business: SAMPLE_BUSINESS,
    printer: SAMPLE_PRINTER,
    processedRefs: {},
  }
}

/** Sales created after this moment were made in this session (shown as "New") */
export const APP_STARTED_AT = Date.now()

let state: AppDataState = createInitialState()
const listeners = new Set<() => void>()

function setState(updater: (s: AppDataState) => AppDataState) {
  state = updater(state)
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getAppData(): AppDataState {
  return state
}

/** Subscribe a component to one slice of the store, e.g. `useAppData(s => s.products)` */
export function useAppData<T>(selector: (s: AppDataState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state))
}

let idCounter = 0
export function newId(prefix: string): string {
  idCounter += 1
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10)
  return `${prefix}-${Date.now().toString(36)}-${idCounter}-${rand}`
}

/* ------------------------------------------------------------------ */
/* Sales                                                               */
/* ------------------------------------------------------------------ */

export interface CompleteSaleInput {
  /** Unique id created when the cashier presses "Complete sale" */
  clientRef: string
  lines: CartLine[]
  discount: Discount | null
  paymentMethod: PaymentMethod
  cashReceived?: number
  cashier: { id: string; name: string }
}

export class SaleError extends Error {}

export function completeSale(input: CompleteSaleInput): Transaction {
  // Same request twice (double tap, retry) → return the first result
  const existingId = state.processedRefs[input.clientRef]
  if (existingId) {
    const existing = state.transactions.find((t) => t.id === existingId)
    if (existing) return existing
  }

  const priced = priceCart(input.lines, state.products, input.discount)
  if (priced.lines.length === 0) throw new SaleError('The order is empty.')
  for (const l of priced.lines) {
    if (l.product.trackStock && l.product.stock < l.quantity) {
      throw new SaleError(`Only ${l.product.stock} × ${l.product.name} left in stock.`)
    }
  }
  if (input.paymentMethod === 'cash') {
    if (input.cashReceived === undefined || input.cashReceived < priced.total) {
      throw new SaleError('Cash received is less than the total.')
    }
  }

  const seq =
    state.transactions.reduce((max, t) => Math.max(max, Number(t.receiptNo.split('-').pop()) || 0), 0) + 1
  const now = new Date().toISOString()
  const tx: Transaction = {
    id: newId('t'),
    receiptNo: formatReceiptNo(state.business.receiptPrefix, seq),
    createdAt: now,
    items: priced.lines.map((l) => ({
      productId: l.productId,
      name: l.product.name,
      unitPrice: l.product.price,
      quantity: l.quantity,
      lineTotal: l.lineTotal,
    })),
    subtotal: priced.subtotal,
    discount: priced.discountAmount,
    total: priced.total,
    paymentMethod: input.paymentMethod,
    cashReceived: input.paymentMethod === 'cash' ? input.cashReceived : undefined,
    change: input.paymentMethod === 'cash' ? (input.cashReceived ?? 0) - priced.total : undefined,
    cashierId: input.cashier.id,
    cashierName: input.cashier.name,
    status: 'completed',
  }

  setState((s) => {
    const qtyById = new Map(tx.items.map((i) => [i.productId, i.quantity]))
    const movements: StockMovement[] = []
    const products = s.products.map((p) => {
      const q = qtyById.get(p.id)
      if (!q || !p.trackStock) return p
      const stock = p.stock - q
      movements.push({
        id: newId('m'),
        productId: p.id,
        type: 'sale',
        quantity: -q,
        balanceAfter: stock,
        note: tx.receiptNo,
        createdAt: now,
        byName: input.cashier.name,
      })
      return { ...p, stock }
    })
    return {
      ...s,
      products,
      transactions: [tx, ...s.transactions],
      movements: [...movements, ...s.movements],
      processedRefs: { ...s.processedRefs, [input.clientRef]: tx.id },
    }
  })
  return tx
}

/* ------------------------------------------------------------------ */
/* Products & categories                                               */
/* ------------------------------------------------------------------ */

export type ProductInput = Omit<Product, 'id' | 'createdAt'> & { id?: string }

export function saveProduct(input: ProductInput, byName: string): Product {
  const existing = input.id ? state.products.find((p) => p.id === input.id) : undefined
  const product: Product = existing
    ? { ...existing, ...input, id: existing.id }
    : { ...input, id: newId('p'), createdAt: new Date().toISOString() }

  setState((s) => {
    const movements = [...s.movements]
    // Record a manual stock change made through the product form
    const before = existing?.trackStock ? existing.stock : 0
    if (product.trackStock && product.stock !== before) {
      movements.unshift({
        id: newId('m'),
        productId: product.id,
        type: existing ? 'adjustment' : 'restock',
        quantity: product.stock - before,
        balanceAfter: product.stock,
        note: existing ? 'Edited in product form' : 'Opening stock',
        createdAt: new Date().toISOString(),
        byName,
      })
    }
    return {
      ...s,
      movements,
      products: existing ? s.products.map((p) => (p.id === product.id ? product : p)) : [...s.products, product],
    }
  })
  return product
}

export function setProductActive(id: string, active: boolean) {
  setState((s) => ({ ...s, products: s.products.map((p) => (p.id === id ? { ...p, active } : p)) }))
}

export function setProductArchived(id: string, archived: boolean) {
  setState((s) => ({
    ...s,
    products: s.products.map((p) => (p.id === id ? { ...p, archived, active: archived ? false : p.active } : p)),
  }))
}

export function productHasSales(id: string): boolean {
  return state.transactions.some((t) => t.items.some((i) => i.productId === id))
}

/** Permanent delete is only allowed when the product was never sold */
export function deleteProduct(id: string) {
  if (productHasSales(id)) throw new Error('This product has sales history. Archive it instead.')
  setState((s) => ({ ...s, products: s.products.filter((p) => p.id !== id) }))
}

export function saveCategory(input: { id?: string; name: string; active?: boolean }): Category {
  const name = input.name.trim()
  if (!name) throw new Error('Category name is required.')
  if (state.categories.some((c) => c.id !== input.id && c.name.toLowerCase() === name.toLowerCase())) {
    throw new Error('A category with this name already exists.')
  }
  const existing = input.id ? state.categories.find((c) => c.id === input.id) : undefined
  const category: Category = existing
    ? { ...existing, name, active: input.active ?? existing.active }
    : { id: newId('c'), name, active: input.active ?? true, sortOrder: state.categories.length + 1 }
  setState((s) => ({
    ...s,
    categories: existing ? s.categories.map((c) => (c.id === category.id ? category : c)) : [...s.categories, category],
  }))
  return category
}

export function moveCategory(id: string, direction: -1 | 1) {
  setState((s) => {
    const sorted = [...s.categories].sort((a, b) => a.sortOrder - b.sortOrder)
    const i = sorted.findIndex((c) => c.id === id)
    const j = i + direction
    if (i < 0 || j < 0 || j >= sorted.length) return s
    ;[sorted[i], sorted[j]] = [sorted[j], sorted[i]]
    return { ...s, categories: sorted.map((c, idx) => ({ ...c, sortOrder: idx + 1 })) }
  })
}

export function deleteCategory(id: string) {
  if (state.products.some((p) => p.categoryId === id)) {
    throw new Error('Move or delete the products in this category first.')
  }
  setState((s) => ({ ...s, categories: s.categories.filter((c) => c.id !== id) }))
}

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

export function adjustStock(input: {
  productId: string
  type: Exclude<StockMovementType, 'sale'>
  /** For restock/wastage: amount to add/remove. For adjustment: the new counted total. */
  amount: number
  note?: string
  byName: string
}) {
  setState((s) => {
    const product = s.products.find((p) => p.id === input.productId)
    if (!product) return s
    let delta: number
    if (input.type === 'adjustment') delta = input.amount - product.stock
    else if (input.type === 'wastage') delta = -Math.abs(input.amount)
    else delta = Math.abs(input.amount)
    const stock = Math.max(0, product.stock + delta)
    return {
      ...s,
      products: s.products.map((p) => (p.id === product.id ? { ...p, stock } : p)),
      movements: [
        {
          id: newId('m'),
          productId: product.id,
          type: input.type,
          quantity: stock - product.stock,
          balanceAfter: stock,
          note: input.note?.trim() || undefined,
          createdAt: new Date().toISOString(),
          byName: input.byName,
        },
        ...s.movements,
      ],
    }
  })
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export function updateBusiness(patch: Partial<BusinessSettings>) {
  setState((s) => ({ ...s, business: { ...s.business, ...patch } }))
}

export function updatePrinter(patch: Partial<PrinterSettings>) {
  setState((s) => ({ ...s, printer: { ...s.printer, ...patch } }))
}
