/** One sample sent by a collar: pulse in bpm and body temperature in °C. */
export class TelemetryReading {
  id: string;
  deviceId: string;
  animalId: string;
  heartRate: number;
  temperature: number;
  recordedAt: string;

  constructor(init: Partial<TelemetryReading> = {}) {
    this.id = init.id ?? '';
    this.deviceId = init.deviceId ?? '';
    this.animalId = init.animalId ?? '';
    this.heartRate = init.heartRate ?? 0;
    this.temperature = init.temperature ?? 0;
    this.recordedAt = init.recordedAt ?? '';
  }
}
