/**
 * Printer service: settings for THIS device, the current connection, and
 * printReceipt(). Screens only call printReceipt(); they don't need to know
 * whether a real printer or test mode is used.
 */
import { useSyncExternalStore } from 'react'
import type { BusinessSettings, PrinterSettings, Transaction } from '@/types'
import { PRINT_DOTS, encodeReceipt, imageToRaster } from './escpos'
import { encodeReceiptImage, pictureBody } from './imageReceipt'
import { buildOrderSlip, buildReceipt, type ReceiptLine } from './receiptFormat'
import { BluetoothTransport, PreviewTransport, type PrinterTransport } from './transports'

/** Bluetooth link to the saved printer */
export type PrinterLink = 'none' | 'connecting' | 'connected' | 'lost' | 'needs-tap'

const SETTINGS_KEY = 'adt.printer.v1'

export const DEFAULT_PRINTER: PrinterSettings = {
  mode: 'preview',
  paperWidth: 58,
  autoPrint: false,
  autoPrintOrder: true,
  showLogo: true,
  copies: 1,
  cut: false,
  font: 'sans',
  orderFont: 'printer',
  keepAwake: true,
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
  font: 'sans' | 'printer'
  /** Time spent reconnecting the printer before sending, in ms */
  connectMs: number
  /** Time spent sending the data, in ms */
  sendMs: number
}

interface PrinterState {
  settings: PrinterSettings
  transport: PrinterTransport | null
  /** Last few jobs, shown in Printer Settings (test mode receipt viewer) */
  jobs: PrintJob[]
  busy: boolean
  link: PrinterLink
}

function loadSettings(): PrinterSettings {
  try {
    return { ...DEFAULT_PRINTER, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') }
  } catch {
    return DEFAULT_PRINTER
  }
}

let state: PrinterState = { settings: loadSettings(), transport: null, jobs: [], busy: false, link: 'none' }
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
  if (patch.mode === 'bluetooth') void connectSaved()
  if (patch.mode === 'preview') clearTimeout(retryTimer)
}

let retryTimer: ReturnType<typeof setTimeout> | undefined

function adopt(t: BluetoothTransport) {
  if (state.transport && state.transport !== t) {
    ;(state.transport as BluetoothTransport).onDisconnect = null
    state.transport.disconnect()
  }
  t.onDisconnect = () => {
    if (state.transport !== t) return
    set({ link: 'lost' })
    scheduleReconnect(5_000)
  }
  set({ transport: t })
}

function scheduleReconnect(ms: number) {
  clearTimeout(retryTimer)
  retryTimer = setTimeout(() => void connectSaved(), ms)
}

/**
 * Connects to the printer saved on this device, without the picker when
 * Chrome allows it. Called when the app opens, when it comes back to the
 * front, and again every few seconds after the printer drops.
 */
async function connectSaved(): Promise<boolean> {
  const { settings } = state
  if (settings.mode !== 'bluetooth' || !settings.btDeviceId) return false
  clearTimeout(retryTimer)
  let t = state.transport as BluetoothTransport | null
  if (t?.isConnected()) {
    if (state.link !== 'connected') set({ link: 'connected' })
    return true
  }
  if (!t) {
    try {
      t = await BluetoothTransport.restore(settings.btDeviceId)
    } catch {
      t = null
    }
    if (!t) {
      // This Chrome cannot hand the printer back: one tap on "Reconnect" is needed
      set({ link: 'needs-tap' })
      return false
    }
    adopt(t)
  }
  set({ link: 'connecting' })
  try {
    await t.connect()
    set({ link: 'connected' })
    return true
  } catch {
    set({ link: 'lost' })
    if (document.visibilityState === 'visible') scheduleReconnect(5_000)
    return false
  }
}

/**
 * Many small printers switch themselves off after a few idle minutes. A
 * harmless command every minute ("select printer", prints nothing) keeps them
 * awake while the app is open, so the link does not drop between sales.
 */
const KEEP_AWAKE_MS = 60_000
const KEEP_AWAKE_BYTES = new Uint8Array([0x1b, 0x3d, 0x01])

function keepAwake() {
  const { settings, transport, busy } = state
  if (settings.mode !== 'bluetooth' || settings.keepAwake === false || busy) return
  if (!transport?.isConnected()) return
  transport.write(KEEP_AWAKE_BYTES).catch(() => {
    // A dropped link is picked up by the disconnect handler
  })
}

/**
 * One tap from the POS screen. Reconnects without the picker when Chrome
 * allows it; otherwise opens the picker. Call from a button tap.
 */
export async function reconnectPrinter(): Promise<string> {
  const { settings } = state
  if (settings.btDeviceId && state.link !== 'needs-tap' && (await connectSaved())) return settings.btName ?? 'printer'
  return pairBluetoothPrinter()
}

/**
 * Called when the cashier taps Pay: reconnects the printer now if it has
 * dropped, so the order slip does not wait for it after payment.
 */
export function warmUpPrinter() {
  if (state.settings.mode === 'bluetooth' && state.link !== 'connected' && state.link !== 'connecting') void connectSaved()
}

/** Start-up: reconnect the saved printer, and again whenever the app is reopened */
export function startPrinterAutoConnect() {
  void connectSaved()
  setInterval(keepAwake, KEEP_AWAKE_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.link !== 'connected') void connectSaved()
  })
}

/** Opens the Bluetooth picker. Call from a button tap. The choice is remembered. */
export async function pairBluetoothPrinter(opts: { showAll?: boolean } = {}): Promise<string> {
  const t = await BluetoothTransport.pair({ showAll: opts.showAll, savedName: state.settings.btName })
  adopt(t)
  updatePrinterSettings({ mode: 'bluetooth', btDeviceId: t.id, btName: t.name })
  set({ link: 'connected' })
  return t.name
}

/** Forgets the printer on this device */
export function disconnectPrinter() {
  clearTimeout(retryTimer)
  state.transport?.disconnect()
  updatePrinterSettings({ btDeviceId: undefined, btName: undefined })
  set({ transport: null, link: 'none' })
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

/** Order slip (drinks to make). Uses its own font setting: printer font is the fastest. */
export async function printOrderSlip(tx: Transaction, business: BusinessSettings, opts: { reprint?: boolean } = {}): Promise<PrintJob> {
  const { settings } = state
  const lines = buildOrderSlip(tx, business, { paperWidth: settings.paperWidth, reprint: opts.reprint })
  return printLines(lines, `Order ${tx.receiptNo}`, { reprint: opts.reprint, font: settings.orderFont ?? 'printer' })
}

/** Prints any prepared lines (used by the close-shift report) */
export async function printLines(
  lines: ReceiptLine[],
  title: string,
  opts: { reprint?: boolean; font?: 'sans' | 'printer' } = {},
): Promise<PrintJob> {
  const { settings } = state
  let font = opts.font ?? settings.font
  let bytes: Uint8Array
  if (font === 'sans' && lines.some((l) => l.medium)) {
    font = 'printer' // what the slip mostly is; the on-screen copy draws the drinks in sans-serif
    // Order slip: only the drinks as a sans-serif picture, the rest in the
    // printer's own font. About half the data of an all-picture slip.
    const pictures = new Map<ReceiptLine, number[]>()
    for (let i = 0; i < lines.length; ) {
      if (!lines[i].medium) {
        i++
        continue
      }
      const start = i
      while (i < lines.length && lines[i].medium) i++
      const group = lines.slice(start, i)
      pictures.set(group[0], await pictureBody(group, settings.paperWidth))
      group.slice(1).forEach((l) => pictures.set(l, []))
    }
    bytes = encodeReceipt(lines, { copies: settings.copies, cut: settings.cut, pictures })
  } else if (font === 'sans') {
    bytes = await encodeReceiptImage(lines, { paperWidth: settings.paperWidth, copies: settings.copies, cut: settings.cut })
  } else {
    const logo = lines.some((l) => l.kind === 'logo') ? await logoFor(settings.paperWidth) : null
    bytes = encodeReceipt(lines, { copies: settings.copies, cut: settings.cut, logo })
  }

  let transport: PrinterTransport
  const t0 = performance.now()
  if (settings.mode === 'bluetooth') {
    if (!state.transport?.isConnected()) await connectSaved()
    if (!state.transport) {
      throw new Error(
        settings.btDeviceId
          ? 'The printer is not connected. Open Printer Settings and tap “Reconnect printer”.'
          : 'No printer connected. Open Printer Settings and tap “Connect printer”.',
      )
    }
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
    font,
    connectMs: Math.round(performance.now() - t0),
    sendMs: 0,
  }
  set({ busy: true })
  const t1 = performance.now()
  try {
    await transport.write(bytes)
    job.sendMs = Math.round(performance.now() - t1)
  } catch (e) {
    job.ok = false
    job.error = e instanceof Error ? e.message : 'Printing failed.'
  } finally {
    set({ busy: false, jobs: [job, ...state.jobs].slice(0, 10) })
  }
  if (!job.ok) throw new Error(job.error)
  return job
}
