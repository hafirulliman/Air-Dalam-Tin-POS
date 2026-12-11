/**
 * Printer transports — how bytes reach a printer.
 *
 * Kept separate from the receipt layout and ESC/POS encoding, so other
 * transports (USB, network printer, a printing helper app…) can be added
 * later without touching the POS.
 *
 * BluetoothTransport is UNTESTED with real hardware so far. It follows the
 * common pattern for BLE thermal printers: find a writable characteristic and
 * send the data in small chunks. Many cheap printers only speak "classic"
 * Bluetooth (SPP), which browsers cannot use — those will not appear.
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

export function bluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.bluetooth && window.isSecureContext
}

export class BluetoothTransport implements PrinterTransport {
  kind = 'bluetooth' as const
  name: string
  private device: BluetoothDevice
  private characteristic: BluetoothRemoteGATTCharacteristic | null = null

  private constructor(device: BluetoothDevice) {
    this.device = device
    this.name = device.name || 'Bluetooth printer'
  }

  /** Must be called from a tap/click (browser rule). Opens the device picker. */
  static async pair(): Promise<BluetoothTransport> {
    if (!bluetoothSupported()) throw new Error('This browser cannot use Bluetooth printers. Use Chrome on Android, Windows or macOS.')
    const device = await navigator.bluetooth!.requestDevice({ acceptAllDevices: true, optionalServices: PRINTER_SERVICES })
    const t = new BluetoothTransport(device)
    await t.connect()
    return t
  }

  private async connect() {
    const server = await this.device.gatt?.connect()
    if (!server) throw new Error('Could not connect to the printer.')
    for (const service of await server.getPrimaryServices()) {
      for (const ch of await service.getCharacteristics()) {
        if (ch.properties.writeWithoutResponse || ch.properties.write) {
          this.characteristic = ch
          return
        }
      }
    }
    server.disconnect()
    throw new Error('This device has no printable connection. It may not be a supported BLE printer.')
  }

  isConnected() {
    return !!this.device.gatt?.connected && !!this.characteristic
  }

  async write(data: Uint8Array) {
    if (!this.isConnected()) await this.connect()
    const ch = this.characteristic!
    const chunk = 100 // small chunks: many printers have tiny buffers
    for (let i = 0; i < data.length; i += chunk) {
      const part = data.slice(i, i + chunk)
      if (ch.properties.writeWithoutResponse && ch.writeValueWithoutResponse) await ch.writeValueWithoutResponse(part)
      else await ch.writeValue(part)
      await new Promise((r) => setTimeout(r, 20))
    }
  }

  disconnect() {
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
