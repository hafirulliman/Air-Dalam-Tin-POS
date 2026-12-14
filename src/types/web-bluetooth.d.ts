// Minimal Web Bluetooth typings (not yet part of TypeScript's DOM library).
// Only what the printer module uses.

interface BluetoothRemoteGATTCharacteristic {
  uuid: string
  properties: { write: boolean; writeWithoutResponse: boolean }
  writeValue(value: BufferSource): Promise<void>
  writeValueWithResponse?(value: BufferSource): Promise<void>
  writeValueWithoutResponse?(value: BufferSource): Promise<void>
}

interface BluetoothRemoteGATTService {
  uuid: string
  getCharacteristics(): Promise<BluetoothRemoteGATTCharacteristic[]>
}

interface BluetoothRemoteGATTServer {
  connected: boolean
  connect(): Promise<BluetoothRemoteGATTServer>
  disconnect(): void
  getPrimaryServices(): Promise<BluetoothRemoteGATTService[]>
}

interface BluetoothDevice extends EventTarget {
  id: string
  name?: string
  gatt?: BluetoothRemoteGATTServer
}

interface RequestDeviceOptions {
  acceptAllDevices?: boolean
  filters?: { services?: string[]; namePrefix?: string }[]
  optionalServices?: string[]
}

interface Bluetooth {
  getAvailability?(): Promise<boolean>
  /** Devices this site was allowed before (not in every Chrome version) */
  getDevices?(): Promise<BluetoothDevice[]>
  requestDevice(options: RequestDeviceOptions): Promise<BluetoothDevice>
}

interface Navigator {
  bluetooth?: Bluetooth
}
