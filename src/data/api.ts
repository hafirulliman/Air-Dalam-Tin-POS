/**
 * Every call to the Supabase database lives here.
 * Functions throw on failure; screens catch the error and show a message.
 */
import type { BusinessSettings, Category, Discount, PaymentMethod, Product, Shift, ShiftReport, StockMovementType, Transaction } from '@/types'
import { supabase } from '@/lib/supabase'
import {
  fromBusiness,
  fromProduct,
  toBusiness,
  toCategory,
  toMovement,
  toProduct,
  toShift,
  toShiftReport,
  toTransaction,
  toUser,
  type TransactionRow,
} from './mappers'

const TX_SELECT = '*, transaction_items(*), refunds(*, refund_items(*))'
const PAGE = 1000 // Supabase returns at most 1000 rows per request

/** Result of a query that must return data */
function check<T>(res: { data: T; error: unknown }): NonNullable<T> {
  if (res.error) throw res.error
  if (res.data === null || res.data === undefined) throw new Error('The server returned no data.')
  return res.data as NonNullable<T>
}

/** Result of a query that may legitimately find nothing (maybeSingle) */
function maybe<T>(res: { data: T | null; error: unknown }): T | null {
  if (res.error) throw res.error
  return res.data
}

/* ---------------------------- Catalogue ---------------------------- */

export async function fetchCatalog() {
  const [products, categories, business] = await Promise.all([
    supabase.from('products').select('*').order('name'),
    supabase.from('categories').select('*').order('sort_order'),
    supabase.from('business_settings').select('*').eq('id', 1).maybeSingle(),
  ])
  return {
    products: check(products).map(toProduct),
    categories: check(categories).map(toCategory),
    business: (() => {
      const row = maybe(business)
      return row ? toBusiness(row) : null
    })(),
  }
}

export async function insertProduct(p: Omit<Product, 'id' | 'createdAt'>): Promise<Product> {
  return toProduct(check(await supabase.from('products').insert(fromProduct(p)).select().single()))
}

export async function updateProduct(id: string, p: Omit<Product, 'id' | 'createdAt'>): Promise<Product> {
  // Stock is changed only through adjustStock() so every change is logged
  const { stock: _stock, ...row } = fromProduct(p)
  return toProduct(check(await supabase.from('products').update(row).eq('id', id).select().single()))
}

export async function patchProduct(id: string, patch: { active?: boolean; archived?: boolean }) {
  check(await supabase.from('products').update(patch).eq('id', id).select('id').single())
}

export async function deleteProductRow(id: string) {
  check(await supabase.from('products').delete().eq('id', id).select('id').single())
}

export async function productSalesCount(id: string): Promise<number> {
  const res = await supabase.from('transaction_items').select('id', { count: 'exact', head: true }).eq('product_id', id)
  if (res.error) throw res.error
  return res.count ?? 0
}

/** Uploads a product photo (resized first) and returns its public URL */
export async function uploadProductImage(file: Blob): Promise<string> {
  const ext = file.type === 'image/jpeg' ? 'jpg' : 'webp'
  const path = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.${ext}`
  check(await supabase.storage.from('product-images').upload(path, file, { contentType: file.type || 'image/webp', upsert: false }))
  return supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl
}

export async function insertCategory(name: string, sortOrder: number): Promise<Category> {
  return toCategory(check(await supabase.from('categories').insert({ name, sort_order: sortOrder }).select().single()))
}

export async function updateCategory(id: string, patch: { name?: string; active?: boolean; sort_order?: number }) {
  check(await supabase.from('categories').update(patch).eq('id', id).select('id').single())
}

export async function deleteCategoryRow(id: string) {
  check(await supabase.from('categories').delete().eq('id', id).select('id').single())
}

export async function saveBusiness(patch: Partial<BusinessSettings>) {
  check(await supabase.from('business_settings').update(fromBusiness(patch)).eq('id', 1).select('id').single())
}

/* ------------------------------ Users ------------------------------ */

export async function fetchProfile(id: string) {
  const row = maybe(await supabase.from('profiles').select('*').eq('id', id).maybeSingle())
  return row ? toUser(row) : null
}

export async function fetchProfiles() {
  return check(await supabase.from('profiles').select('*').order('created_at')).map(toUser)
}

export async function updateProfile(id: string, patch: { full_name?: string; role?: 'owner' | 'cashier'; active?: boolean }) {
  check(await supabase.from('profiles').update(patch).eq('id', id).select('id').single())
}

/* ------------------------------ Sales ------------------------------ */

/** All sales in a time range (paged past Supabase's 1000-row limit) */
export async function fetchTransactions(opts: { start: Date; end: Date; sample: boolean }): Promise<Transaction[]> {
  const out: Transaction[] = []
  for (let from = 0; from < 50 * PAGE; from += PAGE) {
    const rows = check(
      await supabase
        .from('transactions')
        .select(TX_SELECT)
        .eq('is_sample', opts.sample)
        .gte('created_at', opts.start.toISOString())
        .lt('created_at', opts.end.toISOString())
        .order('created_at', { ascending: false })
        .range(from, from + PAGE - 1),
    ) as TransactionRow[]
    out.push(...rows.map(toTransaction))
    if (rows.length < PAGE) break
  }
  return out
}

export async function searchTransactions(query: string, sample: boolean): Promise<Transaction[]> {
  const q = query.replace(/[%_,()]/g, '').trim()
  const rows = check(
    await supabase
      .from('transactions')
      .select(TX_SELECT)
      .eq('is_sample', sample)
      .ilike('receipt_no', `%${q}%`)
      .order('created_at', { ascending: false })
      .limit(200),
  ) as TransactionRow[]
  return rows.map(toTransaction)
}

export async function fetchTransaction(id: string): Promise<Transaction | null> {
  const row = maybe(await supabase.from('transactions').select(TX_SELECT).eq('id', id).maybeSingle()) as TransactionRow | null
  return row ? toTransaction(row) : null
}

export interface SaleRequest {
  clientRef: string
  lines: { productId: string; quantity: number }[]
  discount: Discount | null
  paymentMethod: PaymentMethod
  cashReceived?: number
  /** Split payments only: the part paid by QR */
  qrAmount?: number
  isSample: boolean
  /** Set when uploading a sale that was taken while offline */
  offlineCreatedAt?: string
}

/** Calls the database's complete_sale function. Returns the new sale's id. */
export async function rpcCompleteSale(req: SaleRequest, signal?: AbortSignal): Promise<string> {
  let call = supabase.rpc('complete_sale', {
    p_client_ref: req.clientRef,
    p_items: req.lines.map((l) => ({ product_id: l.productId, quantity: l.quantity })),
    p_payment_method: req.paymentMethod,
    p_discount_type: req.discount?.type,
    p_discount_value: req.discount?.value ?? 0,
    p_cash_received: req.cashReceived,
    p_is_sample: req.isSample,
    p_offline: Boolean(req.offlineCreatedAt),
    p_created_at: req.offlineCreatedAt,
    // Sent only for split sales, so cash and QR sales also work on a database without the split update
    ...(req.qrAmount !== undefined ? { p_qr_amount: req.qrAmount } : {}),
  })
  if (signal) call = call.abortSignal(signal)
  return check(await call)
}

export async function voidSale(id: string) {
  check(await supabase.rpc('void_sale', { p_transaction_id: id }))
}

export async function generateSampleSales(days: number): Promise<number> {
  return check(await supabase.rpc('generate_sample_sales', { p_days: days }))
}

export async function deleteSampleData(): Promise<number> {
  return check(await supabase.rpc('delete_sample_data'))
}

export async function countSampleSales(): Promise<number> {
  const res = await supabase.from('transactions').select('id', { count: 'exact', head: true }).eq('is_sample', true)
  if (res.error) throw res.error
  return res.count ?? 0
}

/* ---------------------------- Inventory ---------------------------- */

export async function rpcAdjustStock(productId: string, type: Exclude<StockMovementType, 'sale' | 'void' | 'refund'>, amount: number, note?: string) {
  return check(await supabase.rpc('adjust_stock', { p_product_id: productId, p_type: type, p_amount: amount, p_note: note ?? undefined }))
}

export async function fetchMovements(productId?: string) {
  let q = supabase.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(50)
  if (productId) q = q.eq('product_id', productId)
  return check(await q).map(toMovement)
}

/* ------------------------------ Shifts ----------------------------- */

/** The shift that is open now (real or training), or null */
export async function fetchOpenShift(sample: boolean): Promise<Shift | null> {
  const row = maybe(
    await supabase.from('shifts').select('*').eq('status', 'open').eq('is_sample', sample).maybeSingle(),
  )
  return row ? toShift(row) : null
}

export async function fetchShifts(sample: boolean, limit = 60): Promise<Shift[]> {
  return check(
    await supabase.from('shifts').select('*').eq('is_sample', sample).order('opened_at', { ascending: false }).limit(limit),
  ).map(toShift)
}

export async function rpcOpenShift(openingCash: number, sample: boolean): Promise<string> {
  return check(await supabase.rpc('open_shift', { p_opening_cash: openingCash, p_is_sample: sample }))
}

export async function rpcShiftSummary(shiftId: string): Promise<ShiftReport> {
  return toShiftReport(check(await supabase.rpc('shift_summary', { p_shift_id: shiftId })))
}

export async function rpcCloseShift(shiftId: string, countedCash: number | undefined, note: string): Promise<ShiftReport> {
  return toShiftReport(
    check(await supabase.rpc('close_shift', { p_shift_id: shiftId, p_counted_cash: countedCash, p_note: note || undefined })),
  )
}

/** Pay in / pay out on the open shift. clientRef makes a retried tap count once. */
export async function rpcAddCashMovement(req: {
  clientRef: string
  type: 'pay_in' | 'pay_out'
  amount: number
  comment: string
  sample: boolean
}): Promise<string> {
  return check(
    await supabase.rpc('add_cash_movement', {
      p_client_ref: req.clientRef,
      p_type: req.type,
      p_amount: req.amount,
      p_comment: req.comment || undefined,
      p_is_sample: req.sample,
    }),
  )
}

/* ------------------------------ Refunds ---------------------------- */

/**
 * Refund some or all drinks of a sale (owner only). The database works out
 * the amount from the original sale. clientRef makes a retried tap count once.
 */
export async function rpcRefundSale(req: {
  clientRef: string
  transactionId: string
  items: { itemId: string; quantity: number }[]
  method: 'cash' | 'qr'
  reason: string
}): Promise<string> {
  return check(
    await supabase.rpc('refund_sale', {
      p_client_ref: req.clientRef,
      p_transaction_id: req.transactionId,
      p_items: req.items.map((i) => ({ item_id: i.itemId, quantity: i.quantity })),
      p_method: req.method,
      p_reason: req.reason || undefined,
    }),
  )
}
