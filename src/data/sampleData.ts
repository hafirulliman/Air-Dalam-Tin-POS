/**
 * SAMPLE DATA — Phase 1 only.
 *
 * Everything in this file is made up so the screens can be designed and
 * tested with realistic numbers. It is generated with a fixed random seed,
 * so the same history appears every time the app loads.
 *
 * From Phase 2 this file is replaced by data loaded from Supabase.
 */
import type {
  AppUser,
  BusinessSettings,
  Category,
  PaymentMethod,
  PrinterSettings,
  Product,
  StockMovement,
  Transaction,
  TransactionItem,
} from '@/types'
import { addDays, startOfDay } from '@/lib/dates'

/* Deterministic pseudo-random generator (mulberry32) */
function createRandom(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pickWeighted<T>(rand: () => number, items: { value: T; weight: number }[]): T {
  const total = items.reduce((s, i) => s + i.weight, 0)
  let r = rand() * total
  for (const item of items) {
    r -= item.weight
    if (r <= 0) return item.value
  }
  return items[items.length - 1].value
}

export const SAMPLE_USERS: AppUser[] = [
  { id: 'u-owner', name: 'Hafirul', email: 'owner@airdalamtin.my', role: 'owner', active: true },
  { id: 'u-cashier', name: 'Aina', email: 'cashier@airdalamtin.my', role: 'cashier', active: true },
]

export const SAMPLE_CATEGORIES: Category[] = [
  { id: 'c-tea', name: 'Tea', sortOrder: 1, active: true },
  { id: 'c-sparkle', name: 'Sparkle', sortOrder: 2, active: true },
  { id: 'c-choc', name: 'Choc Ovaltine', sortOrder: 3, active: true },
  { id: 'c-yogurt', name: 'Yogurt', sortOrder: 4, active: true },
  { id: 'c-yakult', name: 'Yakult', sortOrder: 5, active: true },
  { id: 'c-milky', name: 'Milky', sortOrder: 6, active: true },
  { id: 'c-others', name: 'Others', sortOrder: 7, active: true },
]

const CREATED = '2026-09-01T09:00:00.000Z'

type Seed = Omit<Product, 'createdAt' | 'archived' | 'active' | 'lowStockThreshold'> &
  Partial<Pick<Product, 'active' | 'archived' | 'lowStockThreshold'>> & { popularity: number }

const PRODUCT_SEEDS: Seed[] = [
  { id: 'p-tea', name: 'Tea', categoryId: 'c-tea', price: 600, tint: '#c9b36a', trackStock: true, stock: 64, popularity: 9 },
  { id: 'p-lemon-tea', name: 'Lemon Tea', categoryId: 'c-tea', price: 600, tint: '#e0a83c', trackStock: true, stock: 41, popularity: 6 },
  { id: 'p-peach-tea', name: 'Peach Tea', categoryId: 'c-tea', price: 700, tint: '#f0a070', trackStock: false, stock: 0, popularity: 4 },
  { id: 'p-tea-sparkle', name: 'Tea Sparkle', categoryId: 'c-sparkle', price: 700, tint: '#d9a441', trackStock: true, stock: 52, popularity: 12 },
  { id: 'p-lychee-sparkle', name: 'Lychee Sparkle', categoryId: 'c-sparkle', price: 700, tint: '#f1c9cf', trackStock: true, stock: 8, popularity: 5 },
  { id: 'p-blue-sparkle', name: 'Blue Lemonade', categoryId: 'c-sparkle', price: 800, tint: '#5fa8e8', trackStock: true, stock: 0, popularity: 4 },
  { id: 'p-choc', name: 'Choc Ovaltine', categoryId: 'c-choc', price: 800, tint: '#8a5a3b', topping: '#e8d5bf', trackStock: true, stock: 47, popularity: 11 },
  { id: 'p-dino', name: 'Ovaltine Dinosaur', categoryId: 'c-choc', price: 900, tint: '#6e4630', topping: '#7a4c32', trackStock: true, stock: 23, popularity: 6 },
  { id: 'p-yogurt', name: 'Yogurt', categoryId: 'c-yogurt', price: 800, tint: '#d7d3f2', trackStock: true, stock: 30, popularity: 7 },
  { id: 'p-mango-yogurt', name: 'Mango Yogurt', categoryId: 'c-yogurt', price: 900, tint: '#f2c14e', trackStock: true, stock: 6, popularity: 5 },
  { id: 'p-yakult', name: 'Yakult', categoryId: 'c-yakult', price: 800, tint: '#ef9aa8', trackStock: true, stock: 36, popularity: 8 },
  { id: 'p-apple-yakult', name: 'Green Apple Yakult', categoryId: 'c-yakult', price: 800, tint: '#b6d97a', trackStock: true, stock: 19, popularity: 4 },
  { id: 'p-milky', name: 'Milky', categoryId: 'c-milky', price: 700, tint: '#e9dcc4', trackStock: true, stock: 44, popularity: 7 },
  { id: 'p-strawberry-milky', name: 'Strawberry Milky', categoryId: 'c-milky', price: 800, tint: '#f3b3c2', trackStock: false, stock: 0, popularity: 5 },
  { id: 'p-rootbeer', name: 'Rootbeer Cloud', categoryId: 'c-others', price: 900, tint: '#5b3420', topping: '#efe4d2', trackStock: true, stock: 28, popularity: 10 },
  { id: 'p-coconut', name: 'Coconut', categoryId: 'c-others', price: 900, tint: '#f1ead8', trackStock: true, stock: 15, popularity: 6 },
  { id: 'p-water', name: 'Mineral Water', categoryId: 'c-others', price: 200, tint: '#cfe6f5', trackStock: false, stock: 0, popularity: 0, active: false },
]

export const SAMPLE_PRODUCTS: Product[] = PRODUCT_SEEDS.map(({ popularity: _p, ...p }) => ({
  active: true,
  archived: false,
  lowStockThreshold: 10,
  createdAt: CREATED,
  ...p,
}))

export const SAMPLE_BUSINESS: BusinessSettings = {
  name: 'Air Dalam Tin',
  tagline: 'Minuman sejuk dalam tin',
  address: 'Pop-up booth, Dataran Bandar, Kuala Lumpur',
  phone: '012-345 6789',
  receiptPrefix: 'INV',
  receiptFooter: 'Terima kasih! Thank you, come again.',
  defaultLowStock: 10,
}

export const SAMPLE_PRINTER: PrinterSettings = {
  paperWidth: 58,
  autoPrint: false,
  showLogo: true,
  copies: 1,
}

/** Customers come more often at lunch and in the evening */
const HOUR_WEIGHTS: { value: number; weight: number }[] = [
  { value: 10, weight: 3 },
  { value: 11, weight: 6 },
  { value: 12, weight: 10 },
  { value: 13, weight: 10 },
  { value: 14, weight: 8 },
  { value: 15, weight: 7 },
  { value: 16, weight: 8 },
  { value: 17, weight: 10 },
  { value: 18, weight: 11 },
  { value: 19, weight: 10 },
  { value: 20, weight: 8 },
  { value: 21, weight: 5 },
]

const PAYMENT_WEIGHTS: { value: PaymentMethod; weight: number }[] = [
  { value: 'cash', weight: 55 },
  { value: 'qr', weight: 35 },
  { value: 'card', weight: 10 },
]

export function formatReceiptNo(prefix: string, seq: number): string {
  return `${prefix}-${String(seq).padStart(6, '0')}`
}

/**
 * Generates ~60 days of sales history ending at `now`.
 * Today's sales only include orders up to the current time.
 */
export function generateSampleTransactions(now = new Date(), days = 60): Transaction[] {
  const rand = createRandom(20261215)
  const sellable = PRODUCT_SEEDS.filter((p) => p.popularity > 0)
  const productWeights = sellable.map((p) => ({ value: p, weight: p.popularity }))
  const today = startOfDay(now)
  const raw: Omit<Transaction, 'id' | 'receiptNo'>[] = []

  for (let d = days - 1; d >= 0; d--) {
    const day = addDays(today, -d)
    const weekday = day.getDay()
    const weekend = weekday === 0 || weekday === 6
    // Slow upward trend + weekend boost + day-to-day noise
    const base = 62 + (days - d) * 0.35 + (weekend ? 28 : 0)
    const orders = Math.round(base * (0.8 + rand() * 0.4))

    for (let o = 0; o < orders; o++) {
      const hour = pickWeighted(rand, HOUR_WEIGHTS)
      const created = new Date(day)
      created.setHours(hour, Math.floor(rand() * 60), Math.floor(rand() * 60), 0)
      if (created > now) continue

      const lineCount = pickWeighted(rand, [
        { value: 1, weight: 62 },
        { value: 2, weight: 28 },
        { value: 3, weight: 8 },
        { value: 4, weight: 2 },
      ])
      const items = new Map<string, TransactionItem>()
      for (let l = 0; l < lineCount; l++) {
        const p = pickWeighted(rand, productWeights)
        const qty = rand() < 0.85 ? 1 : 2
        const existing = items.get(p.id)
        if (existing) {
          existing.quantity += qty
          existing.lineTotal = existing.quantity * existing.unitPrice
        } else {
          items.set(p.id, { productId: p.id, name: p.name, unitPrice: p.price, quantity: qty, lineTotal: p.price * qty })
        }
      }
      const lines = [...items.values()]
      const subtotal = lines.reduce((s, i) => s + i.lineTotal, 0)
      const discount = subtotal >= 2400 && rand() < 0.12 ? 100 : 0
      const total = subtotal - discount
      const paymentMethod = pickWeighted(rand, PAYMENT_WEIGHTS)
      let cashReceived: number | undefined
      if (paymentMethod === 'cash') {
        const notes = [500, 1000, 2000, 5000, 10000]
        cashReceived = rand() < 0.3 ? total : notes.find((n) => n >= total) ?? total
      }
      raw.push({
        createdAt: created.toISOString(),
        items: lines,
        subtotal,
        discount,
        total,
        paymentMethod,
        cashReceived,
        change: cashReceived !== undefined ? cashReceived - total : undefined,
        cashierId: 'u-cashier',
        cashierName: 'Aina',
        status: 'completed',
      })
    }
  }

  raw.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  // A couple of voided sales so that state can be designed for
  const voidAt = [raw.length - 40, raw.length - 230]
  return raw
    .map((t, i) => ({
      ...t,
      id: `t-${i + 1}`,
      receiptNo: formatReceiptNo(SAMPLE_BUSINESS.receiptPrefix, i + 1),
      status: voidAt.includes(i) ? ('voided' as const) : t.status,
    }))
    .reverse() // newest first
}

export function generateSampleMovements(products: Product[], now = new Date()): StockMovement[] {
  const rand = createRandom(4242)
  const out: StockMovement[] = []
  let n = 0
  for (const p of products.filter((x) => x.trackStock)) {
    const restockDay = addDays(startOfDay(now), -Math.floor(rand() * 5) - 1)
    restockDay.setHours(9, Math.floor(rand() * 50), 0, 0)
    const qty = 48 + Math.floor(rand() * 4) * 12
    out.push({
      id: `m-${++n}`,
      productId: p.id,
      type: 'restock',
      quantity: qty,
      balanceAfter: p.stock + Math.floor(qty * 0.7),
      note: 'Morning prep batch',
      createdAt: restockDay.toISOString(),
      byName: 'Hafirul',
    })
    if (rand() < 0.35) {
      const t = new Date(restockDay)
      t.setHours(21, 40)
      out.push({
        id: `m-${++n}`,
        productId: p.id,
        type: 'wastage',
        quantity: -(1 + Math.floor(rand() * 3)),
        balanceAfter: p.stock,
        note: 'Spilled / damaged cup',
        createdAt: t.toISOString(),
        byName: 'Aina',
      })
    }
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}
