/**
 * The cashier's current order.
 *
 * Saved to this device's storage after every change, so an unfinished order
 * survives a page reload, an accidental tab close or a dead battery.
 * (Only the unfinished order is kept here; sales are saved in the database.)
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Discount } from '@/types'
import type { CartLine } from '@/features/pos/cartMath'

const STORAGE_KEY = 'adt.cart.v1'

interface CartState {
  lines: CartLine[]
  discount: Discount | null
  updatedAt: string | null
}

interface CartValue extends CartState {
  add: (productId: string, qty?: number) => void
  setQuantity: (productId: string, qty: number) => void
  remove: (productId: string) => void
  setDiscount: (d: Discount | null) => void
  clear: () => void
}

const EMPTY: CartState = { lines: [], discount: null, updatedAt: null }
const CartContext = createContext<CartValue | null>(null)

function load(): CartState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return EMPTY
    const parsed = JSON.parse(raw) as CartState
    if (!Array.isArray(parsed.lines)) return EMPTY
    return {
      lines: parsed.lines.filter((l) => typeof l.productId === 'string' && Number.isInteger(l.quantity) && l.quantity > 0),
      discount: parsed.discount ?? null,
      updatedAt: parsed.updatedAt ?? null,
    }
  } catch {
    return EMPTY
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartState>(load)

  useEffect(() => {
    try {
      if (cart.lines.length === 0 && !cart.discount) localStorage.removeItem(STORAGE_KEY)
      else localStorage.setItem(STORAGE_KEY, JSON.stringify(cart))
    } catch {
      /* storage full or blocked — cart still works in memory */
    }
  }, [cart])

  const update = useCallback((fn: (s: CartState) => CartState) => {
    setCart((s) => ({ ...fn(s), updatedAt: new Date().toISOString() }))
  }, [])

  const add = useCallback(
    (productId: string, qty = 1) =>
      update((s) => {
        const found = s.lines.find((l) => l.productId === productId)
        return {
          ...s,
          lines: found
            ? s.lines.map((l) => (l.productId === productId ? { ...l, quantity: Math.min(99, l.quantity + qty) } : l))
            : [...s.lines, { productId, quantity: qty }],
        }
      }),
    [update],
  )

  const setQuantity = useCallback(
    (productId: string, qty: number) =>
      update((s) => ({
        ...s,
        lines:
          qty <= 0
            ? s.lines.filter((l) => l.productId !== productId)
            : s.lines.map((l) => (l.productId === productId ? { ...l, quantity: Math.min(99, qty) } : l)),
      })),
    [update],
  )

  const remove = useCallback(
    (productId: string) => update((s) => ({ ...s, lines: s.lines.filter((l) => l.productId !== productId) })),
    [update],
  )

  const setDiscount = useCallback((discount: Discount | null) => update((s) => ({ ...s, discount })), [update])
  const clear = useCallback(() => setCart(EMPTY), [])

  const value = useMemo(
    () => ({ ...cart, add, setQuantity, remove, setDiscount, clear }),
    [cart, add, setQuantity, remove, setDiscount, clear],
  )
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartValue {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
