import type { PaymentMethod } from '@/types'

const rmFormatter = new Intl.NumberFormat('en-MY', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 1600 → "RM16.00" */
export function formatRM(sen: number): string {
  const sign = sen < 0 ? '-' : ''
  return `${sign}RM${rmFormatter.format(Math.abs(sen) / 100)}`
}

/** 125000 → "RM1.3k" — for chart axes only */
export function formatRMCompact(sen: number): string {
  const rm = sen / 100
  if (Math.abs(rm) >= 1000) return `RM${(rm / 1000).toFixed(rm >= 10000 ? 0 : 1)}k`
  return `RM${Math.round(rm)}`
}

/** "16.50" (user input) → 1650. Returns NaN for invalid input. */
export function parseRM(input: string): number {
  const cleaned = input.replace(/[^0-9.]/g, '')
  if (cleaned === '' || cleaned.split('.').length > 2) return Number.NaN
  return Math.round(Number.parseFloat(cleaned) * 100)
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-MY').format(n)
}

export function formatPercent(ratio: number, digits = 0): string {
  return `${(ratio * 100).toFixed(digits)}%`
}

export function formatTime(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return d.toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit', hour12: false })
}

export function formatDate(iso: string | Date, opts?: Intl.DateTimeFormatOptions): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return d.toLocaleDateString('en-MY', opts ?? { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(iso: string | Date): string {
  return `${formatDate(iso)} • ${formatTime(iso)}`
}

export function formatRelative(iso: string, now = Date.now()): string {
  const diff = Math.round((now - new Date(iso).getTime()) / 1000)
  if (diff < 45) return 'Just now'
  if (diff < 3600) return `${Math.round(diff / 60)} min ago`
  if (diff < 86400) return `${Math.round(diff / 3600)} h ago`
  return formatDate(iso, { day: 'numeric', month: 'short' })
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  qr: 'QR Pay',
  card: 'Card',
  split: 'Split',
}

/** Order used everywhere payment methods are listed or charted. A split sale is charted as its cash and QR parts. */
export const PAYMENT_ORDER: Exclude<PaymentMethod, 'split'>[] = ['cash', 'qr', 'card']

/** Buttons on the checkout screen */
export const CHECKOUT_METHODS: PaymentMethod[] = ['cash', 'qr', 'split']

/** Card is no longer offered; old card sales still show up where there are any */
export const usedPaymentOrder = (byPayment: Record<Exclude<PaymentMethod, 'split'>, { orders: number }>) =>
  PAYMENT_ORDER.filter((m) => m !== 'card' || byPayment[m].orders > 0)

/** How much of a sale was paid each way. A split sale: QR part + cash part. */
export function paymentParts(t: { paymentMethod: PaymentMethod; total: number; qrAmount?: number }): Partial<Record<Exclude<PaymentMethod, 'split'>, number>> {
  if (t.paymentMethod !== 'split') return { [t.paymentMethod]: t.total }
  const qr = Math.min(t.qrAmount ?? 0, t.total)
  return { cash: t.total - qr, qr }
}
