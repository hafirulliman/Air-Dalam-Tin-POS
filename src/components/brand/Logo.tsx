import { cn } from '@/lib/cn'

/** The mascot's head on its blue tile (app icon style) */
export function LogoMark({ className }: { className?: string }) {
  return (
    <img
      src="/brand/mark.webp"
      alt=""
      aria-hidden
      draggable={false}
      className={cn('size-10 shrink-0 rounded-xl bg-[#6aa6bd] object-cover select-none', className)}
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
    <div className={cn('flex items-center gap-2.5', className)}>
      <LogoMark />
      <div className="leading-none">
        <div className="text-[19px] font-extrabold tracking-tight text-text italic">
          Air Dalam <span className="text-brand-ink">Tin</span>
        </div>
        <div className="mt-1 text-[10px] font-semibold tracking-[0.18em] text-subtle uppercase">Point of Sale</div>
      </div>
    </div>
  )
}
