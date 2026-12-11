/**
 * Printer service: settings for THIS device, the current connection, and
 * printReceipt(). Screens only call printReceipt(); they don't need to know
 * whether a real printer or test mode is used.
 */
import { useSyncExternalStore } from 'react'
import type { BusinessSettings, PrinterSettings, Transaction } from '@/types'
import { PRINT_DOTS, encodeReceipt, imageToRaster } from './escpos'
import { buildReceipt, type ReceiptLine } from './receiptFormat'
import { BluetoothTransport, PreviewTransport, type PrinterTransport } from './transports'

const SETTINGS_KEY = 'adt.printer.v1'

export const DEFAULT_PRINTER: PrinterSettings = {
  mode: 'preview',
  paperWidth: 58,
  autoPrint: false,
  showLogo: true,
  copies: 1,
  cut: false,
}

export interface PrintJob {
  id: string
  at: string
  /** Receipt number, or a title such as "Shift #12 close report" */
  receiptNo: string
  bytes: Uint8Array
  transport: string
  ok: boolean
  error?: string
  /** Exactly what was sent, for the on-screen viewer */
  lines: ReceiptLine[]
  reprint: boolean
}

interface PrinterState {
  settings: PrinterSettings
  transport: PrinterTransport | null
  /** Last few jobs, shown in Printer Settings (test mode receipt viewer) */
  jobs: PrintJob[]
  busy: boolean
}

function loadSettings(): PrinterSettings {
  try {
    return { ...DEFAULT_PRINTER, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') }
  } catch {
    return DEFAULT_PRINTER
  }
}

let state: PrinterState = { settings: loadSettings(), transport: null, jobs: [], busy: false }
const listeners = new Set<() => void>()
function set(patch: Partial<PrinterState>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export function usePrinter(): PrinterState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

export function getPrinterSettings(): PrinterSettings {
  return state.settings
}

export function updatePrinterSettings(patch: Partial<PrinterSettings>) {
  const settings = { ...state.settings, ...patch }
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  set({ settings })
}

/** Opens the Bluetooth picker. Call from a button tap. */
export async function pairBluetoothPrinter(): Promise<string> {
  const t = await BluetoothTransport.pair()
  state.transport?.disconnect()
  set({ transport: t })
  updatePrinterSettings({ mode: 'bluetooth' })
  return t.name
}

export function disconnectPrinter() {
  state.transport?.disconnect()
  set({ transport: null })
}

let logoCache: { width: number; raster: Awaited<ReturnType<typeof imageToRaster>> } | null = null
async function logoFor(width: 58 | 80) {
  const dots = Math.round(PRINT_DOTS[width] * 0.3)
  if (logoCache?.width === dots) return logoCache.raster
  const raster = await imageToRaster('/receipt-logo.png', dots)
  logoCache = { width: dots, raster }
  return raster
}

/**
 * Prints a receipt. In test mode nothing is sent anywhere; the job is kept
 * so it can be viewed in Printer Settings.
 */
export async function printReceipt(tx: Transaction, business: BusinessSettings, opts: { reprint?: boolean } = {}): Promise<PrintJob> {
  const { settings } = state
  const lines = buildReceipt(tx, business, { paperWidth: settings.paperWidth, showLogo: settings.showLogo, reprint: opts.reprint })
  return printLines(lines, tx.receiptNo, { reprint: opts.reprint })
}

/** Prints any prepared lines (used by the close-shift report) */
export async function printLines(lines: ReceiptLine[], title: string, opts: { reprint?: boolean } = {}): Promise<PrintJob> {
  const { settings } = state
  const logo = lines.some((l) => l.kind === 'logo') ? await logoFor(settings.paperWidth) : null
  const bytes = encodeReceipt(lines, { copies: settings.copies, cut: settings.cut, logo })

  let transport: PrinterTransport
  if (settings.mode === 'bluetooth') {
    if (!state.transport) throw new Error('No printer connected. Open Printer Settings and tap “Connect printer”.')
    transport = state.transport
  } else {
    transport = new PreviewTransport()
  }

  const job: PrintJob = {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    receiptNo: title,
    bytes,
    transport: transport.name,
    ok: true,
    lines,
    reprint: !!opts.reprint,
  }
  set({ busy: true })
  try {
    await transport.write(bytes)
  } catch (e) {
    job.ok = false
    job.error = e instanceof Error ? e.message : 'Printing failed.'
  } finally {
    set({ busy: false, jobs: [job, ...state.jobs].slice(0, 10) })
  }
  if (!job.ok) throw new Error(job.error)
  return job
}
