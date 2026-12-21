/**
 * Completing a sale.
 *
 * 1. Online: the database function complete_sale() checks and saves the sale
 *    (prices come from the database, never from the tablet).
 * 2. No connection / server unreachable: the sale is saved in this device's
 *    offline queue and uploaded automatically later. The cashier is told so.
 * 3. The database refuses (e.g. out of stock): an error is shown and nothing
 *    is saved, so the cashier can fix the order.
 */
import type { Discount, PaymentMethod, Transaction } from '@/types'
import { fetchTransaction, rpcCompleteSale, type SaleRequest } from '@/data/api'
import { errorMessage, isNetworkError } from '@/lib/supabase'
import { getAppData } from '@/store/dataStore'
import { enqueueSale } from '@/store/outbox'
import { priceCart, type CartLine } from './cartMath'

export class SaleError extends Error {}

export interface CompleteSaleInput {
  clientRef: string
  lines: CartLine[]
  discount: Discount | null
  paymentMethod: PaymentMethod
  cashReceived?: number
  /** Split payments only: the part paid by QR. The rest is paid in cash. */
  qrAmount?: number
  isSample: boolean
  cashier: { id: string; name: string }
}

export interface SaleResult {
  tx: Transaction
  /** true = saved on this device only, waiting for internet */
  queued: boolean
}

const TIMEOUT_MS = 15_000

export async function completeSale(input: CompleteSaleInput): Promise<SaleResult> {
  const { products, business } = getAppData()
  const priced = priceCart(input.lines, products, input.discount)
  if (priced.lines.length === 0) throw new SaleError('The order is empty.')
  if (!input.isSample) {
    for (const l of priced.lines) {
      if (l.product.trackStock && l.product.stock < l.quantity) {
        throw new SaleError(`Only ${Math.max(0, l.product.stock)} × ${l.product.name} left in stock.`)
      }
    }
  }
  if (input.paymentMethod === 'cash' && (input.cashReceived === undefined || input.cashReceived < priced.total)) {
    throw new SaleError('Cash received is less than the total.')
  }
  const split = input.paymentMethod === 'split'
  const cashPart = split ? priced.total - (input.qrAmount ?? 0) : 0
  if (split) {
    if (!input.qrAmount || input.qrAmount < 1) throw new SaleError('Enter how much the customer pays in cash.')
    if (input.qrAmount >= priced.total) throw new SaleError('The QR part must be less than the total. Choose QR Pay for the full amount.')
    if (input.cashReceived === undefined || input.cashReceived < cashPart) throw new SaleError('Cash received is less than the cash part.')
  }

  const request: SaleRequest = {
    clientRef: input.clientRef,
    lines: priced.lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
    discount: input.discount,
    paymentMethod: input.paymentMethod,
    cashReceived: input.paymentMethod === 'cash' || split ? input.cashReceived : undefined,
    qrAmount: split ? input.qrAmount : undefined,
    isSample: input.isSample,
  }

  const now = new Date().toISOString()
  const preview: Transaction = {
    id: input.clientRef,
    receiptNo: `${input.isSample ? 'TEST-' : ''}${business.receiptPrefix}-OFFLINE-${input.clientRef.slice(0, 4).toUpperCase()}`,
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
    qrAmount: request.qrAmount,
    cashReceived: request.cashReceived,
    change: request.cashReceived !== undefined ? request.cashReceived - (split ? cashPart : priced.total) : undefined,
    cashierId: input.cashier.id,
    cashierName: input.cashier.name,
    status: 'completed',
    isSample: input.isSample,
    pending: true,
  }

  const queue = (): SaleResult => {
    enqueueSale({ request: { ...request, offlineCreatedAt: now }, preview, attempts: 0, state: 'pending' })
    return { tx: preview, queued: true }
  }

  if (!navigator.onLine) return queue()

  let id: string
  try {
    id = await rpcCompleteSale(request, AbortSignal.timeout(TIMEOUT_MS))
  } catch (e) {
    // The sale may or may not have reached the server; the queue retries with
    // the same clientRef, and the database ignores the duplicate.
    if (isNetworkError(e)) return queue()
    // The database has not had the split payment update yet (Supabase SQL file split_payment)
    if (split && /p_qr_amount|Unknown payment method|qr_amount/i.test(String((e as { message?: string })?.message ?? ''))) {
      throw new SaleError('Split payment is not set up in the database yet. Use Cash or QR Pay for now, and ask the owner to run the split payment SQL.')
    }
    throw new SaleError(errorMessage(e))
  }

  try {
    const tx = await fetchTransaction(id)
    if (tx) return { tx, queued: false }
  } catch {
    /* saved, but couldn't load it back — fall through */
  }
  return { tx: { ...preview, id, pending: false, receiptNo: 'Saved' }, queued: false }
}
