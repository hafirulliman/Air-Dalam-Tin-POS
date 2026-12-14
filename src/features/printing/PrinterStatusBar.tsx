import { useState } from 'react'
import { Loader2, PrinterIcon } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/lib/cn'
import { reconnectPrinter, usePrinter } from './printer'

/**
 * Strip on the POS screen, shown only while the Bluetooth printer is not
 * connected, so it can be reconnected with one tap without leaving the sale.
 */
export function PrinterStatusBar({ className }: { className?: string }) {
  const { settings, link } = usePrinter()
  const [busy, setBusy] = useState(false)
  const { toast } = useToast()
  if (settings.mode !== 'bluetooth' || link === 'connected') return null

  const connecting = link === 'connecting' || busy
  const name = settings.btName ?? 'printer'
  const tap = async () => {
    setBusy(true)
    try {
      const n = await reconnectPrinter()
      toast({ tone: 'success', title: `Printer connected: ${n}` })
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not connect.'
      if (!/cancel|chosen/i.test(msg)) toast({ tone: 'error', title: 'Printer not connected', description: msg })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={cn('flex items-center gap-3 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2', className)}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-warning/15 text-warning-ink">
        {connecting ? <Loader2 className="size-4 animate-spin" /> : <PrinterIcon className="size-4" />}
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-sm font-semibold text-text">
          {connecting ? `Connecting to ${name}…` : settings.btDeviceId ? `Printer not connected: ${name}` : 'No printer chosen'}
        </div>
        <div className="truncate text-xs text-muted">
          {!settings.btDeviceId
            ? 'Turn the printer on, then tap Connect.'
            : link === 'needs-tap'
              ? 'Chrome needs one tap after the app reopens. Tap Reconnect.'
              : 'Turn the printer on. It connects by itself in a few seconds.'}
        </div>
      </div>
      <Button size="sm" variant="outline" onClick={tap} disabled={busy}>
        {settings.btDeviceId ? 'Reconnect' : 'Connect'}
      </Button>
    </div>
  )
}
