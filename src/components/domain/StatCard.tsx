import type { ReactNode } from 'react'
import { Card } from '@/components/ui/Card'
import { Delta } from '@/components/ui/misc'
import { cn } from '@/lib/cn'

const iconTones = {
  brand: 'bg-brand/15 text-brand-ink',
  success: 'bg-success/15 text-success-ink',
  violet: 'bg-violet/15 text-violet-ink',
  warning: 'bg-warning/15 text-warning-ink',
}

export function StatCard({
  icon,
  label,
  value,
  delta,
  tone = 'brand',
  className,
}: {
  icon: ReactNode
  label: string
  value: ReactNode
  delta?: number | null
  tone?: keyof typeof iconTones
  className?: string
}) {
  return (
    <Card className={cn('p-4', className)}>
      <div className="flex items-start justify-between gap-2">
        <div className={cn('flex size-10 items-center justify-center rounded-xl [&_svg]:size-5', iconTones[tone])}>{icon}</div>
        {delta !== undefined && <Delta value={delta} />}
      </div>
      <div className="mt-3 text-xl font-bold tracking-tight text-text tabular sm:text-2xl">{value}</div>
      <div className="mt-0.5 text-xs font-medium text-muted">{label}</div>
    </Card>
  )
}
