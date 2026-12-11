import { Printer } from 'lucide-react'
import type { ShiftReport } from '@/types'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { ReceiptPaper } from '@/features/printing/ReceiptPreview'
import { printLines, usePrinter } from '@/features/printing/printer'
import { useAppData } from '@/store/dataStore'
import { buildShiftReport, shiftTitle } from './shiftReportFormat'

/** Hook: print a shift report on this device's printer (or show it, in test mode) */
export function usePrintShiftReport() {
  const business = useAppData((s) => s.business)
  const { settings } = usePrinter()
  const { toast } = useToast()
  return async (report: ShiftReport, opts: { reprint?: boolean } = {}) => {
    const lines = buildShiftReport(report, business, { paperWidth: settings.paperWidth, showLogo: settings.showLogo, reprint: opts.reprint })
    try {
      await printLines(lines, `${shiftTitle(report)} report`, opts)
      toast(
        settings.mode === 'preview'
          ? { tone: 'info', title: 'Test print only', description: 'The printer is in test mode, so nothing was printed. The report is shown on screen.' }
          : { tone: 'success', title: 'Report sent to printer' },
      )
    } catch (e) {
      toast({ tone: 'error', title: 'Could not print', description: e instanceof Error ? e.message : 'Printing failed.' })
    }
  }
}

/** On-screen close-shift report with a print button */
export function ShiftReportPanel({ report, reprint }: { report: ShiftReport; reprint?: boolean }) {
  const business = useAppData((s) => s.business)
  const { settings, busy } = usePrinter()
  const print = usePrintShiftReport()
  const lines = buildShiftReport(report, business, { paperWidth: settings.paperWidth, showLogo: settings.showLogo, reprint })
  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-panel p-3">
        <ReceiptPaper lines={lines} paperWidth={settings.paperWidth} label={`${shiftTitle(report)} report`} />
      </div>
      <Button block size="lg" icon={<Printer className="size-4" />} loading={busy} onClick={() => void print(report, { reprint })}>
        {settings.mode === 'preview' ? 'Test print report' : 'Print report'}
      </Button>
      {settings.mode === 'preview' && (
        <p className="text-center text-[11px] text-subtle">Printer is in test mode: the report is shown on screen, nothing is printed.</p>
      )}
    </div>
  )
}
