import { useState } from 'react'
import { Bluetooth, BluetoothOff, CheckCircle2, FileText, Printer, Unplug } from 'lucide-react'
import type { PaperWidth, Transaction } from '@/types'
import { Page } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Toggle } from '@/components/ui/Field'
import { Segmented } from '@/components/ui/Segmented'
import { Notice, PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { ReceiptPaper, ReceiptPreview } from '@/features/printing/ReceiptPreview'
import { toHex } from '@/features/printing/escpos'
import { disconnectPrinter, pairBluetoothPrinter, printReceipt, updatePrinterSettings, usePrinter, type PrintJob } from '@/features/printing/printer'
import { bluetoothSupported } from '@/features/printing/transports'
import { cn } from '@/lib/cn'
import { formatTime } from '@/lib/format'
import { useAppData } from '@/store/dataStore'
import { useCurrentUser } from '@/store/session'

function testReceipt(cashier: string): Transaction {
  return {
    id: 'test-print',
    receiptNo: 'TEST-PRINT',
    createdAt: new Date().toISOString(),
    items: [
      { productId: 'x1', name: 'Tea Sparkle', unitPrice: 700, quantity: 1, lineTotal: 700 },
      { productId: 'x2', name: 'Rootbeer Cloud', unitPrice: 900, quantity: 2, lineTotal: 1800 },
    ],
    subtotal: 2500,
    discount: 0,
    total: 2500,
    paymentMethod: 'cash',
    cashReceived: 3000,
    change: 500,
    cashierId: null,
    cashierName: cashier,
    status: 'completed',
    isSample: true,
  }
}

/** Printer settings are stored on THIS device, so the tablet and phone can differ */
export function PrinterSettingsPage() {
  const { settings, transport, jobs, busy } = usePrinter()
  const business = useAppData((s) => s.business)
  const user = useCurrentUser()
  const { toast } = useToast()
  const [pairing, setPairing] = useState(false)
  const [openJob, setOpenJob] = useState<PrintJob | null>(null)
  const bt = bluetoothSupported()
  const connected = !!transport?.isConnected()
  const sample = testReceipt(user.name)

  const pair = async () => {
    setPairing(true)
    try {
      const name = await pairBluetoothPrinter()
      toast({ tone: 'success', title: `Connected to ${name}`, description: 'Now tap “Test print” to check that it really prints.' })
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not connect.'
      // Closing the picker is not an error worth shouting about
      if (!/cancel|chosen/i.test(msg)) toast({ tone: 'error', title: 'Printer not connected', description: msg })
    } finally {
      setPairing(false)
    }
  }

  const testPrint = async () => {
    try {
      const job = await printReceipt(sample, business)
      if (settings.mode === 'preview') {
        setOpenJob(job)
        toast({ tone: 'info', title: 'Test mode: nothing printed', description: `${job.bytes.length} bytes of ESC/POS data generated. See below.` })
      } else {
        toast({ tone: 'success', title: 'Sent to printer', description: 'Check that the paper came out correctly.' })
      }
    } catch (e) {
      toast({ tone: 'error', title: 'Test print failed', description: e instanceof Error ? e.message : 'Printing failed.' })
    }
  }

  return (
    <Page wide className="space-y-5">
      <PageHeader title="Printer Settings" subtitle="Thermal receipt printer (ESC/POS), 58mm or 80mm. Saved on this device only." />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="space-y-4">
          <Card>
            <CardHeader title="Printing mode" subtitle="Each device (tablet, phone) has its own setting." />
            <div className="grid gap-3 p-5 sm:grid-cols-2">
              {(
                [
                  { mode: 'preview', icon: FileText, title: 'Test mode (no printer)', text: 'Receipts are shown on screen. Nothing is sent to a printer. Use this until a printer is available.' },
                  { mode: 'bluetooth', icon: Bluetooth, title: 'Bluetooth printer', text: 'Sends receipts to a paired BLE thermal printer. Chrome on Android only.' },
                ] as const
              ).map(({ mode, icon: Icon, title, text }) => {
                const active = settings.mode === mode
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updatePrinterSettings({ mode })}
                    className={cn(
                      'rounded-2xl border p-4 text-left transition-colors',
                      active ? 'border-brand bg-brand/10 ring-1 ring-brand' : 'border-line bg-raised/40 hover:bg-hover',
                    )}
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-text">
                      <Icon className="size-4" /> {title}
                      {active && <CheckCircle2 className="ml-auto size-4 text-brand-ink" />}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">{text}</p>
                  </button>
                )
              })}
            </div>
          </Card>

          {settings.mode === 'bluetooth' && (
            <Card className="p-5">
              <div className="flex items-start gap-4">
                <div className={cn('flex size-12 shrink-0 items-center justify-center rounded-2xl', bt ? 'bg-brand/15 text-brand-ink' : 'bg-warning/15 text-warning-ink')}>
                  {bt ? <Bluetooth className="size-6" /> : <BluetoothOff className="size-6" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15px] font-semibold text-text">Bluetooth printer</h2>
                    {connected ? <Badge tone="success">Connected: {transport?.name}</Badge> : <Badge>Not connected</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {bt
                      ? 'Turn the printer on, then tap “Connect printer” and pick it from the list. You need to reconnect after the app is closed.'
                      : 'This browser cannot use Bluetooth printers (for example Safari on iPhone/iPad, or Firefox). Use Chrome on the Android tablet. You can still use test mode here.'}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button icon={<Bluetooth className="size-4" />} disabled={!bt} loading={pairing} onClick={() => void pair()}>
                      {connected ? 'Connect another' : 'Connect printer'}
                    </Button>
                    {connected && (
                      <Button variant="ghost" icon={<Unplug className="size-4" />} onClick={disconnectPrinter}>
                        Disconnect
                      </Button>
                    )}
                  </div>
                  <Notice tone="warning" className="mt-4">
                    <b>Not yet tested with a real printer.</b> Bluetooth printing is built for BLE thermal printers that
                    accept ESC/POS, but it has not been checked with your printer model. Some printers only use “classic”
                    Bluetooth, which browsers cannot reach. Do a test print before relying on it.
                  </Notice>
                </div>
              </div>
            </Card>
          )}

          <Card>
            <CardHeader title="Receipt options" />
            <div className="space-y-5 p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-text">Paper width</div>
                  <div className="text-xs text-muted">58mm fits 32 characters per line, 80mm fits 48.</div>
                </div>
                <Segmented
                  ariaLabel="Paper width"
                  value={String(settings.paperWidth) as '58' | '80'}
                  onChange={(v) => updatePrinterSettings({ paperWidth: Number(v) as PaperWidth })}
                  options={[
                    { value: '58', label: '58mm' },
                    { value: '80', label: '80mm' },
                  ]}
                />
              </div>
              <Toggle checked={settings.showLogo} onChange={(v) => updatePrinterSettings({ showLogo: v })} label="Print logo" description="Small logo at the top of each receipt." />
              <Toggle
                checked={settings.autoPrint}
                onChange={(v) => updatePrinterSettings({ autoPrint: v })}
                label="Print automatically after each sale"
                description="Offline sales are not auto-printed until they upload and get a real receipt number."
              />
              <Toggle checked={settings.cut} onChange={(v) => updatePrinterSettings({ cut: v })} label="Cut paper" description="Only for printers with an auto-cutter." />
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-text">Copies</div>
                  <div className="text-xs text-muted">Receipts printed per sale.</div>
                </div>
                <Segmented
                  ariaLabel="Copies"
                  value={String(settings.copies) as '1' | '2'}
                  onChange={(v) => updatePrinterSettings({ copies: Number(v) })}
                  options={[
                    { value: '1', label: '1' },
                    { value: '2', label: '2' },
                  ]}
                />
              </div>
            </div>
          </Card>

          {jobs.length > 0 && (
            <Card>
              <CardHeader title="Recent print jobs" subtitle="On this device since the app was opened" />
              <ul className="mt-2 divide-y divide-line border-t border-line">
                {jobs.map((j) => (
                  <li key={j.id}>
                    <button type="button" onClick={() => setOpenJob(j)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-hover">
                      <Printer className="size-4 text-muted" />
                      <span className="min-w-0 flex-1 truncate text-sm text-text">
                        {j.receiptNo}
                        {j.reprint && ' (reprint)'}
                      </span>
                      <span className="text-xs text-muted">
                        {j.transport} · {formatTime(j.at)}
                      </span>
                      {j.ok ? <Badge tone="success">OK</Badge> : <Badge tone="danger">Failed</Badge>}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <Card className="h-fit p-5 lg:w-[400px]">
          <h2 className="mb-1 text-[15px] font-semibold text-text">{openJob ? `Print job · ${openJob.receiptNo}` : 'Receipt preview'}</h2>
          <p className="mb-4 text-xs text-muted">
            {openJob
              ? `${openJob.bytes.length} bytes of ESC/POS commands · ${openJob.transport}${openJob.error ? ` · ${openJob.error}` : ''}`
              : 'This is exactly the text layout the printer receives.'}
          </p>
          <div className="rounded-2xl bg-panel p-4">
            {openJob ? (
              <ReceiptPaper lines={openJob.lines} paperWidth={settings.paperWidth} label={openJob.receiptNo} />
            ) : (
              <ReceiptPreview tx={sample} business={business} paperWidth={settings.paperWidth} showLogo={settings.showLogo} />
            )}
          </div>
          {openJob && (
            <details className="mt-3 text-xs text-muted">
              <summary className="cursor-pointer">Show raw bytes (for troubleshooting)</summary>
              <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-canvas p-2 font-mono text-[10px] break-all whitespace-pre-wrap">{toHex(openJob.bytes, 400)}</pre>
            </details>
          )}
          <Button block className="mt-4" icon={<Printer className="size-4" />} loading={busy} onClick={() => void testPrint()}>
            {settings.mode === 'preview' ? 'Test print (on screen)' : 'Test print'}
          </Button>
        </Card>
      </div>
    </Page>
  )
}
