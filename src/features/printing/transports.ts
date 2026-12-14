/**
 * Printer transports — how bytes reach a printer.
 *
 * Kept separate from the receipt layout and ESC/POS encoding, so other
 * transports (USB, network printer, a printing helper app…) can be added
 * later without touching the POS.
 *
 * BluetoothTransport talks to BLE thermal printers through Web Bluetooth:
 * it finds the printer's data characteristic and sends the receipt in
 * small pieces. Printers that only speak "classic" Bluetooth (SPP) cannot
 * be reached from a browser.
 */

export interface PrinterTransport {
  kind: 'bluetooth' | 'preview'
  name: string
  isConnected(): boolean
  write(data: Uint8Array): Promise<void>
  disconnect(): void
}

/** GATT services used by common BLE receipt printers */
export const PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000fee7-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000ae30-0000-1000-8000-00805f9b34fb',
]

/**
 * Name starts of common receipt printers. The picker lists only devices
 * whose name starts like this, or that announce a printer service, so
 * TVs, watches and unnamed devices stay out of the list.
 */
const PRINTER_NAMES = [
  'MPT', 'MTP', 'JK', 'PT-', 'PT2', 'RPP', 'XP-', 'POS', 'Printer', 'printer', 'PRINTER', 'BT', 'Thermal', 'GOOJPRT',
  'InnerPrinter', 'PeriPage', 'Paperang', 'MP2', 'MP-', 'HM-', 'ZJ', 'SP-', 'QR', 'Q2', 'M58', 'M80', 'P58', 'P80', 'EM5',
]

/** The data ("print") characteristic of those services, tried first */
const PRINT_CHARACTERISTICS = [
  '00002af1-0000-1000-8000-00805f9b34fb',
  'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f',
  '49535343-8841-43f4-a8d4-ecbe34729bb3',
  '0000ff02-0000-1000-8000-00805f9b34fb',
  '0000ffe1-0000-1000-8000-00805f9b34fb',
  '0000ae01-0000-1000-8000-00805f9b34fb',
]

/**
 * Bytes per Bluetooth write. A BLE packet carries 20 bytes unless the phone
 * and printer agree on more; bigger writes fail on many Android tablets.
 */
const CHUNK = 20

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** One 20-byte write normally takes a few ms; longer than this, the link is stuck */
const WRITE_TIMEOUT_MS = 3_000

export function bluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.bluetooth && window.isSecureContext
}

/** Chrome can give back printers paired before, without the picker */
export function canRestoreBluetooth(): boolean {
  return bluetoothSupported() && typeof navigator.bluetooth?.getDevices === 'function'
}

export class BluetoothTransport implements PrinterTransport {
  kind = 'bluetooth' as const
  name: string
  readonly id: string
  private device: BluetoothDevice
  private characteristic: BluetoothRemoteGATTCharacteristic | null = null
  private connecting: Promise<void> | null = null
  /** One write job at a time: Bluetooth fails if two overlap */
  private queue: Promise<unknown> = Promise.resolve()
  /** Called when the printer drops (turned off, out of range) */
  onDisconnect: (() => void) | null = null

  private constructor(device: BluetoothDevice) {
    this.device = device
    this.id = device.id
    this.name = device.name || 'Bluetooth printer'
    device.addEventListener('gattserverdisconnected', () => {
      this.characteristic = null
      this.onDisconnect?.()
    })
  }

  /** Must be called from a tap/click (browser rule). Opens the device picker. */
  static async pair(opts: { showAll?: boolean; savedName?: string } = {}): Promise<BluetoothTransport> {
    if (!bluetoothSupported()) throw new Error('This browser cannot use Bluetooth printers. Use Chrome on Android, Windows or macOS.')
    const names = opts.savedName ? [opts.savedName, ...PRINTER_NAMES] : PRINTER_NAMES
    const device = await navigator.bluetooth!.requestDevice(
      opts.showAll
        ? { acceptAllDevices: true, optionalServices: PRINTER_SERVICES }
        : {
            filters: [...names.map((namePrefix) => ({ namePrefix })), ...PRINTER_SERVICES.map((s) => ({ services: [s] }))],
            optionalServices: PRINTER_SERVICES,
          },
    )
    const t = new BluetoothTransport(device)
    await t.connect()
    return t
  }

  /** The printer chosen before, if Chrome still allows it. No picker, no tap needed. */
  static async restore(id: string): Promise<BluetoothTransport | null> {
    if (!canRestoreBluetooth()) return null
    const devices = await navigator.bluetooth!.getDevices!()
    const device = devices.find((d) => d.id === id)
    return device ? new BluetoothTransport(device) : null
  }

  connect(): Promise<void> {
    if (this.isConnected()) return Promise.resolve()
    this.connecting ??= this.doConnect().finally(() => {
      this.connecting = null
    })
    return this.connecting
  }

  private async doConnect() {
    const server = await this.device.gatt?.connect()
    if (!server) throw new Error('Could not connect to the printer.')
    const writable: BluetoothRemoteGATTCharacteristic[] = []
    for (const service of await server.getPrimaryServices()) {
      for (const ch of await service.getCharacteristics()) {
        if (ch.properties.writeWithoutResponse || ch.properties.write) writable.push(ch)
      }
    }
    const known = PRINT_CHARACTERISTICS.map((u) => writable.find((c) => c.uuid.toLowerCase() === u)).find(Boolean)
    const pick = known ?? writable[0]
    if (!pick) {
      server.disconnect()
      throw new Error('This device has no printable connection. It may not be a supported BLE printer.')
    }
    this.characteristic = pick
  }

  isConnected() {
    return !!this.device.gatt?.connected && !!this.characteristic
  }

  write(data: Uint8Array): Promise<void> {
    const job = this.queue.then(() => this.send(data))
    this.queue = job.catch(() => undefined)
    return job
  }

  private async send(data: Uint8Array) {
    await this.connect()
    for (let i = 0, n = 0; i < data.length; i += CHUNK, n++) {
      await this.writeChunk(new Uint8Array(data.subarray(i, i + CHUNK)))
      // Bluetooth itself paces the writes; a tiny pause every 320 bytes gives
      // the printer's small buffer a moment to catch up
      if (n % 16 === 15) await sleep(4)
    }
  }

  private async writeChunk(part: Uint8Array<ArrayBuffer>) {
    for (let attempt = 0; ; attempt++) {
      try {
        if (!this.isConnected()) await this.connect()
        const ch = this.characteristic!
        const write =
          ch.properties.writeWithoutResponse && ch.writeValueWithoutResponse
            ? ch.writeValueWithoutResponse(part)
            : ch.writeValueWithResponse
              ? ch.writeValueWithResponse(part)
              : ch.writeValue(part)
        // A write that never finishes means the link is half dead: give up on it and retry
        await Promise.race([write, sleep(WRITE_TIMEOUT_MS).then(() => Promise.reject(new Error('no answer')))])
        return
      } catch (e) {
        if (attempt >= 3) {
          const msg = e instanceof Error ? e.message : String(e)
          throw new Error(`Printer stopped answering (${msg}). Check it is on and near the tablet, then try again.`)
        }
        await sleep(150 * (attempt + 1))
      }
    }
  }

  disconnect() {
    this.onDisconnect = null
    this.device.gatt?.disconnect()
  }
}

/** Test mode: accepts the bytes and does nothing — no printer needed */
export class PreviewTransport implements PrinterTransport {
  kind = 'preview' as const
  name = 'Test mode (no printer)'
  isConnected() {
    return true
  }
  async write() {
    await new Promise((r) => setTimeout(r, 250))
  }
  disconnect() {}
}
