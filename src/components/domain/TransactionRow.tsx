import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import type { Transaction } from '@/types'
import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/cn'
import { formatDate, formatRM, formatTime } from '@/lib/format'
import { PaymentLabel } from './payment'

export function TransactionRow({ tx, showDate, highlight }: { tx: Transaction; showDate?: boolean; highlight?: boolean }) {
  const units = tx.items.reduce((s, i) => s + i.quantity, 0)
  return (
    <Link
      to={`/sales/${tx.id}`}
      className={cn(
        'group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-raised/70 sm:px-5',
        highlight && 'animate-slide-up bg-success/6',
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={cn('truncate text-sm font-semibold text-text tabular', tx.status === 'voided' && 'line-through opacity-60')}>
            #{tx.receiptNo}
          </span>
          {tx.status === 'voided' && <Badge tone="danger">Voided</Badge>}
          {tx.status === 'completed' && (tx.refundedTotal ?? 0) > 0 && (
            <Badge tone="warning">{tx.refundedTotal! >= tx.total ? 'Refunded' : 'Part refunded'}</Badge>
          )}
          {highlight && <Badge tone="success">New</Badge>}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
          <span className="tabular">{showDate ? `${formatDate(tx.createdAt, { day: 'numeric', month: 'short' })}, ` : ''}{formatTime(tx.createdAt)}</span>
          <span className="text-subtle">•</span>
          <PaymentLabel method={tx.paymentMethod} />
          <span className="text-subtle">•</span>
          <span>{units} item{units === 1 ? '' : 's'}</span>
        </div>
      </div>
      <span className="text-right">
        <span className={cn('block text-sm font-bold text-text tabular', tx.status === 'voided' && 'line-through opacity-60')}>
          {formatRM(tx.total - (tx.refundedTotal ?? 0))}
        </span>
        {(tx.refundedTotal ?? 0) > 0 && <span className="block text-[11px] text-subtle line-through tabular">{formatRM(tx.total)}</span>}
      </span>
      <ChevronRight className="size-4 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  )
}
