import { Bluetooth, BluetoothOff, Printer } from 'lucide-react'
import type { PaperWidth, Transaction } from '@/types'
import { Page } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Toggle } from '@/components/ui/Field'
import { Segmented } from '@/components/ui/Segmented'
import { Notice, PageHeader } from '@/components/ui/misc'
import { ReceiptPreview } from '@/features/printing/ReceiptPreview'
import { cn } from '@/lib/cn'
import { updatePrinter, useAppData } from '@/store/demoStore'

/** Real check: does this browser expose the Web Bluetooth API? */
function bluetoothAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator
}

const SAMPLE_RECEIPT: Transaction = {
  id: 'preview',
  receiptNo: 'INV-000123',
  createdAt: new Date().toISOString(),
  items: [
    { productId: 'p-tea-sparkle', name: 'Tea Sparkle', unitPrice: 700, quantity: 1, lineTotal: 700 },
    { productId: 'p-rootbeer', name: 'Rootbeer Cloud', unitPrice: 900, quantity: 1, lineTotal: 900 },
  ],
  subtotal: 1600,
  discount: 0,
  total: 1600,
  paymentMethod: 'cash',
  cashReceived: 2000,
  change: 400,
  cashierId: 'u-cashier',
  cashierName: 'Aina',
  status: 'completed',
}

export function PrinterSettingsPage() {
  const printer = useAppData((s) => s.printer)
  const business = useAppData((s) => s.business)
  const bt = bluetoothAvailable()

  return (
    <Page wide className="space-y-5">
      <PageHeader title="Printer Settings" subtitle="Thermal receipt printer (ESC/POS), 58mm or 80mm paper." />

      <div className="grid gap-5 lg:grid-cols-[1fr_auto]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-start gap-4">
              <div className={cn('flex size-12 shrink-0 items-center justify-center rounded-2xl', bt ? 'bg-brand/15 text-brand-ink' : 'bg-warning/15 text-warning-ink')}>
                {bt ? <Bluetooth className="size-6" /> : <BluetoothOff className="size-6" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[15px] font-semibold text-text">Printer connection</h2>
                  <Badge>Not connected</Badge>
                </div>
                <p className="mt-1 text-sm text-muted">
                  {bt
                    ? 'This browser supports Web Bluetooth, so a Bluetooth thermal printer can be paired here once printing is built.'
                    : 'This browser does not support Web Bluetooth (for example Safari on iPhone/iPad, or Firefox). Bluetooth printing will need Chrome on Android, or another printing option.'}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button icon={<Bluetooth className="size-4" />} disabled>
                    Pair printer
                  </Button>
                  <Button variant="secondary" icon={<Printer className="size-4" />} disabled>
                    Test print
                  </Button>
                </div>
                <p className="mt-2 text-[11px] text-subtle">Pairing and printing are built and tested with your printer in Phase 5.</p>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Receipt options" subtitle="Saved for this preview session" />
            <div className="space-y-5 p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-text">Paper width</div>
                  <div className="text-xs text-muted">58mm fits 32 characters per line, 80mm fits 48.</div>
                </div>
                <Segmented
                  ariaLabel="Paper width"
                  value={String(printer.paperWidth) as '58' | '80'}
                  onChange={(v) => updatePrinter({ paperWidth: Number(v) as PaperWidth })}
                  options={[
                    { value: '58', label: '58mm' },
                    { value: '80', label: '80mm' },
                  ]}
                />
              </div>
              <Toggle checked={printer.showLogo} onChange={(v) => updatePrinter({ showLogo: v })} label="Print logo" description="Small logo at the top of each receipt." />
              <Toggle
                checked={printer.autoPrint}
                onChange={(v) => updatePrinter({ autoPrint: v })}
                label="Print automatically after each sale"
                description="Takes effect once a printer is connected (Phase 5)."
              />
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-text">Copies</div>
                  <div className="text-xs text-muted">Receipts printed per sale.</div>
                </div>
                <Segmented
                  ariaLabel="Copies"
                  value={String(printer.copies) as '1' | '2'}
                  onChange={(v) => updatePrinter({ copies: Number(v) })}
                  options={[
                    { value: '1', label: '1' },
                    { value: '2', label: '2' },
                  ]}
                />
              </div>
            </div>
          </Card>

          <Notice tone="warning">
            <b>Device support:</b> Web Bluetooth works in Chrome on Android tablets/phones and on Windows laptops. It does
            not work on iPhone or iPad. The printing module is kept separate so other options (for example a printing helper
            app or a network printer) can be added later without changing the POS.
          </Notice>
        </div>

        <Card className="h-fit p-5 lg:w-[400px]">
          <h2 className="mb-4 text-[15px] font-semibold text-text">Receipt preview</h2>
          <div className="rounded-2xl bg-panel p-4">
            <ReceiptPreview tx={SAMPLE_RECEIPT} business={business} paperWidth={printer.paperWidth} showLogo={printer.showLogo} />
          </div>
        </Card>
      </div>
    </Page>
  )
}
