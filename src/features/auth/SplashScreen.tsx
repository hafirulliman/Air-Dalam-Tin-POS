import { Loader2 } from 'lucide-react'
import { LogoMark } from '@/components/brand/Logo'

/** Shown for a moment while the saved login is checked */
export function SplashScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-canvas">
      <LogoMark className="size-14" />
      <Loader2 className="size-5 animate-spin text-muted" aria-label="Loading" />
    </div>
  )
}
