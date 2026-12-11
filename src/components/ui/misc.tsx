import type { ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatPercent } from '@/lib/format'

export function PageHeader({
  title,
  subtitle,
  actions,
  className,
}: {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="min-w-0">
        {/* On phones the title is already shown in the top bar */}
        <h1 className="hidden text-2xl font-bold tracking-tight text-text md:block">{title}</h1>
        {subtitle && <p className="text-sm text-muted md:mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: ReactNode
  title: string
  description?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-10 text-center', className)}>
      <div className="mb-3 flex size-12 items-center justify-center rounded-2xl border border-line bg-raised text-subtle [&_svg]:size-6">
        {icon}
      </div>
      <p className="text-sm font-semibold text-text">{title}</p>
      {description && <p className="mt-1 max-w-xs text-xs text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/** "+12%" / "-4%" with an arrow. Never colour alone: arrow + sign carry the meaning too. */
export function Delta({ value, suffix }: { value: number | null; suffix?: string }) {
  if (value === null || !Number.isFinite(value)) {
    return <span className="text-[11px] font-medium text-subtle">No comparison</span>
  }
  const up = value >= 0
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular',
        up ? 'bg-success/12 text-success-ink' : 'bg-danger/12 text-danger-ink',
      )}
    >
      {up ? <ArrowUpRight className="size-3" aria-hidden /> : <ArrowDownRight className="size-3" aria-hidden />}
      {up ? '+' : ''}
      {formatPercent(value)}
      {suffix && <span className="font-normal opacity-80">&nbsp;{suffix}</span>}
    </span>
  )
}

/** Notice used to say clearly what is sample data or a later-phase feature */
export function Notice({ children, tone = 'info', className }: { children: ReactNode; tone?: 'info' | 'warning'; className?: string }) {
  return (
    <div
      className={cn(
        'flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs leading-relaxed',
        tone === 'info' ? 'border-brand/25 bg-brand/8 text-brand-ink' : 'border-warning/25 bg-warning/8 text-warning-ink',
        className,
      )}
    >
      <Info className="mt-px size-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function KeyValue({ label, value, strong }: { label: ReactNode; value: ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <span className={cn('text-sm', strong ? 'font-semibold text-text' : 'text-muted')}>{label}</span>
      <span className={cn('text-sm tabular', strong ? 'font-bold text-text' : 'text-text')}>{value}</span>
    </div>
  )
}
