import { cn } from '@/lib/cn'

/** Can-with-straw mark used in the logo */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      <path d="M30 6 34 1" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M27.5 13 30 6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <rect x="12" y="11" width="24" height="5" rx="2.5" stroke="currentColor" strokeWidth="3" />
      <path d="M14 16h20l-2.2 25.4A3.5 3.5 0 0 1 28.3 45h-8.6a3.5 3.5 0 0 1-3.5-3.6Z" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M15.6 27h16.8l-1.3 14.3a1.5 1.5 0 0 1-1.5 1.4h-11.2a1.5 1.5 0 0 1-1.5-1.4Z" fill="currentColor" opacity=".28" />
    </svg>
  )
}

export function Logo({ compact, className }: { compact?: boolean; className?: string }) {
  if (compact) {
    return (
      <div className={cn('flex size-10 items-center justify-center rounded-xl bg-brand/15 text-brand-ink', className)}>
        <LogoMark className="size-7" />
      </div>
    )
  }
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand-ink">
        <LogoMark className="size-7" />
      </div>
      <div className="leading-none">
        <div className="text-[19px] font-extrabold tracking-tight text-text italic">
          Air Dalam <span className="text-brand-ink">Tin</span>
        </div>
        <div className="mt-1 text-[10px] font-semibold tracking-[0.18em] text-subtle uppercase">Point of Sale</div>
      </div>
    </div>
  )
}
