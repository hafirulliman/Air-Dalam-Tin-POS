import { Banknote, CreditCard, QrCode, Split, type LucideIcon } from 'lucide-react'
import type { PaymentMethod } from '@/types'
import { cn } from '@/lib/cn'
import { PAYMENT_LABELS } from '@/lib/format'

export const PAYMENT_ICONS: Record<PaymentMethod, LucideIcon> = {
  cash: Banknote,
  qr: QrCode,
  card: CreditCard,
  split: Split,
}

/** Chart colours, in fixed order: cash → series 1, QR → series 2, card → series 3 (split sales are charted as their parts) */
export const PAYMENT_COLORS: Record<Exclude<PaymentMethod, 'split'>, string> = {
  cash: 'var(--color-series-1)',
  qr: 'var(--color-series-2)',
  card: 'var(--color-series-3)',
}

export function PaymentLabel({ method, className }: { method: PaymentMethod; className?: string }) {
  const Icon = PAYMENT_ICONS[method]
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs text-muted', className)}>
      <Icon className="size-3.5" aria-hidden />
      {PAYMENT_LABELS[method]}
    </span>
  )
}
