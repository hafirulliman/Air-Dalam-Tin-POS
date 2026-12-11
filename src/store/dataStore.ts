/**
 * Catalogue store: products, categories and business settings.
 *
 * Loaded from Supabase after sign-in, kept up to date by Realtime (see
 * live.ts) and cached on the device so the POS can still open and take
 * orders when the internet drops.
 */
import { useSyncExternalStore } from 'react'
import type { BusinessSettings, Category, Product, StockMovementType } from '@/types'
import * as api from '@/data/api'
import { isNetworkError } from '@/lib/supabase'

export interface AppDataState {
  status: 'idle' | 'loading' | 'ready' | 'error'
  error?: string
  /** Showing the copy saved on this device because the server could not be reached */
  fromCache: boolean
  categories: Category[]
  products: Product[]
  business: BusinessSettings
}

const CACHE_KEY = 'adt.catalog.v1'

export const DEFAULT_BUSINESS: BusinessSettings = {
  name: 'Air Dalam Tin',
  tagline: '',
  address: '',
  phone: '',
  receiptPrefix: 'INV',
  receiptFooter: '',
  defaultLowStock: 10,
}

const EMPTY: AppDataState = { status: 'idle', fromCache: false, categories: [], products: [], business: DEFAULT_BUSINESS }

let state: AppDataState = EMPTY
const listeners = new Set<() => void>()

function setState(updater: (s: AppDataState) => AppDataState) {
  state = updater(state)
  listeners.forEach((l) => l())
  if (state.status === 'ready' && !state.fromCache) {
    try {
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ products: state.products, categories: state.categories, business: state.business }),
      )
    } catch {
      /* storage full — not critical */
    }
  }
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function getAppData(): AppDataState {
  return state
}

/** Subscribe a component to one slice, e.g. `useAppData(s => s.products)` */
export function useAppData<T>(selector: (s: AppDataState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state))
}

/** Random UUID v4 (crypto.randomUUID is missing on plain-http LAN addresses) */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

export async function loadCatalog(): Promise<void> {
  setState((s) => ({ ...s, status: s.status === 'ready' ? 'ready' : 'loading', error: undefined }))
  try {
    const data = await api.fetchCatalog()
    setState((s) => ({
      ...s,
      status: 'ready',
      fromCache: false,
      products: data.products,
      categories: data.categories,
      business: data.business ?? DEFAULT_BUSINESS,
    }))
  } catch (e) {
    const cached = readCache()
    if (cached && isNetworkError(e)) {
      setState((s) => ({ ...s, ...cached, status: 'ready', fromCache: true }))
      return
    }
    setState((s) => ({ ...s, status: s.products.length ? 'ready' : 'error', error: e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e) }))
  }
}

function readCache(): Pick<AppDataState, 'products' | 'categories' | 'business'> | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function resetAppData() {
  state = EMPTY
  listeners.forEach((l) => l())
}

/** Called by Realtime when a row changes on another device */
export function applyRemote<K extends 'products' | 'categories'>(key: K, row: AppDataState[K][number] | null, deletedId?: string) {
  setState((s) => {
    const list = s[key] as { id: string }[]
    let next: { id: string }[]
    if (deletedId) next = list.filter((x) => x.id !== deletedId)
    else if (row && list.some((x) => x.id === row.id)) next = list.map((x) => (x.id === row.id ? row : x))
    else if (row) next = [...list, row]
    else return s
    if (key === 'categories') next = (next as Category[]).sort((a, b) => a.sortOrder - b.sortOrder)
    return { ...s, [key]: next }
  })
}

export function applyRemoteBusiness(b: BusinessSettings) {
  setState((s) => ({ ...s, business: b }))
}

/* ------------------------------------------------------------------ */
/* Products                                                            */
/* ------------------------------------------------------------------ */

export type ProductInput = Omit<Product, 'id' | 'createdAt'> & { id?: string }

export async function saveProduct(input: ProductInput): Promise<Product> {
  const { id, ...data } = input
  const existing = id ? state.products.find((p) => p.id === id) : undefined
  let product: Product
  if (existing) {
    product = await api.updateProduct(existing.id, data)
    // Stock changes go through the logged stock function
    if (data.trackStock && data.stock !== existing.stock) {
      const stock = await api.rpcAdjustStock(existing.id, 'adjustment', data.stock, 'Edited in product form')
      product = { ...product, stock, trackStock: true }
    }
  } else {
    product = await api.insertProduct({ ...data, stock: 0 })
    if (data.trackStock && data.stock > 0) {
      const stock = await api.rpcAdjustStock(product.id, 'restock', data.stock, 'Opening stock')
      product = { ...product, stock }
    }
  }
  applyRemote('products', product)
  return product
}

export async function setProductActive(id: string, active: boolean) {
  const before = state.products.find((p) => p.id === id)
  if (before) applyRemote('products', { ...before, active }) // instant feedback
  try {
    await api.patchProduct(id, { active })
  } catch (e) {
    if (before) applyRemote('products', before)
    throw e
  }
}

export async function setProductArchived(id: string, archived: boolean) {
  const patch = archived ? { archived: true, active: false } : { archived: false }
  await api.patchProduct(id, patch)
  const before = state.products.find((p) => p.id === id)
  if (before) applyRemote('products', { ...before, ...patch })
}

export async function productHasSales(id: string): Promise<boolean> {
  return (await api.productSalesCount(id)) > 0
}

/** Permanent delete is only allowed when the product was never sold */
export async function deleteProduct(id: string) {
  if (await productHasSales(id)) throw new Error('This product has sales history. Archive it instead.')
  await api.deleteProductRow(id)
  applyRemote('products', null, id)
}

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

export async function saveCategory(input: { id?: string; name: string; active?: boolean }): Promise<void> {
  const name = input.name.trim()
  if (!name) throw new Error('Category name is required.')
  if (state.categories.some((c) => c.id !== input.id && c.name.toLowerCase() === name.toLowerCase())) {
    throw new Error('A category with this name already exists.')
  }
  const existing = input.id ? state.categories.find((c) => c.id === input.id) : undefined
  if (existing) {
    await api.updateCategory(existing.id, { name, active: input.active ?? existing.active })
    applyRemote('categories', { ...existing, name, active: input.active ?? existing.active })
  } else {
    const max = state.categories.reduce((m, c) => Math.max(m, c.sortOrder), 0)
    applyRemote('categories', await api.insertCategory(name, max + 1))
  }
}

export async function moveCategory(id: string, direction: -1 | 1) {
  const sorted = [...state.categories].sort((a, b) => a.sortOrder - b.sortOrder)
  const i = sorted.findIndex((c) => c.id === id)
  const j = i + direction
  if (i < 0 || j < 0 || j >= sorted.length) return
  const a = sorted[i]
  const b = sorted[j]
  applyRemote('categories', { ...a, sortOrder: b.sortOrder })
  applyRemote('categories', { ...b, sortOrder: a.sortOrder })
  await Promise.all([api.updateCategory(a.id, { sort_order: b.sortOrder }), api.updateCategory(b.id, { sort_order: a.sortOrder })])
}

export async function deleteCategory(id: string) {
  if (state.products.some((p) => p.categoryId === id)) {
    throw new Error('Move or delete the products in this category first.')
  }
  await api.deleteCategoryRow(id)
  applyRemote('categories', null, id)
}

/* ------------------------------------------------------------------ */
/* Inventory & settings                                                */
/* ------------------------------------------------------------------ */

export async function adjustStock(input: { productId: string; type: Exclude<StockMovementType, 'sale' | 'void' | 'refund'>; amount: number; note?: string }) {
  const stock = await api.rpcAdjustStock(input.productId, input.type, input.amount, input.note)
  const p = state.products.find((x) => x.id === input.productId)
  if (p) applyRemote('products', { ...p, stock, trackStock: true })
  return stock
}

export async function updateBusiness(patch: Partial<BusinessSettings>) {
  await api.saveBusiness(patch)
  setState((s) => ({ ...s, business: { ...s.business, ...patch } }))
}
