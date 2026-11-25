export type DeviceStatus = 'ONLINE' | 'OFFLINE';

/** IoT collar linked to an animal (TS010: it transmits temperature and pulse). */
export class IotDevice {
  id: string;
  animalId: string;
  serial: string;
  status: DeviceStatus;
  /** Battery level, 0-100. */
  battery: number;
  /** Signal strength, 0-100. */
  signal: number;
  lastSeenAt: string;

  constructor(init: Partial<IotDevice> = {}) {
    this.id = init.id ?? '';
    this.animalId = init.animalId ?? '';
    this.serial = init.serial ?? '';
    this.status = init.status ?? 'ONLINE';
    this.battery = init.battery ?? 100;
    this.signal = init.signal ?? 100;
    this.lastSeenAt = init.lastSeenAt ?? '';
  }
}
