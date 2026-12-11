import { cn } from '@/lib/cn'

/** The full mascot, no background. Size it by height (e.g. h-10); width follows. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <img
      src="/brand/mascot-small.webp"
      alt=""
      aria-hidden
      draggable={false}
      className={cn('h-10 w-auto shrink-0 select-none', className)}
    />
  )
}

/** Full-body mascot, for the login and loading screens */
export function Mascot({ className }: { className?: string }) {
  return <img src="/brand/mascot.webp" alt="Air Dalam Tin mascot" draggable={false} className={cn('h-40 w-auto select-none', className)} />
}

export function Logo({ compact, className }: { compact?: boolean; className?: string }) {
  if (compact) return <LogoMark className={className} />
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <LogoMark className="h-11" />
      <div className="leading-none">
        <div className="text-[19px] font-extrabold tracking-tight text-text italic">
          Air Dalam <span className="text-brand-ink">Tin</span>
        </div>
        <div className="mt-1 text-[10px] font-semibold tracking-[0.18em] text-subtle uppercase">Point of Sale</div>
      </div>
    </div>
  )
}
