import { Loader2 } from 'lucide-react'
import { Mascot } from '@/components/brand/Logo'

/** Shown for a moment while the saved login is checked */
export function SplashScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-canvas">
      <Mascot className="h-36 animate-pop" />
      <Loader2 className="size-5 animate-spin text-muted" aria-label="Loading" />
    </div>
  )
}
