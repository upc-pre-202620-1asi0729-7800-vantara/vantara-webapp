export type AnomalyType = 'HEART_RATE_HIGH' | 'HEART_RATE_LOW' | 'TEMPERATURE_HIGH' | 'TEMPERATURE_LOW';
export type AnomalySeverity = 'WARNING' | 'CRITICAL';

/** Out-of-range vital sign detected on a reading (US031). */
export class IotAnomaly {
  id: string;
  animalId: string;
  type: AnomalyType;
  severity: AnomalySeverity;
  value: number;
  detectedAt: string;

  constructor(init: Partial<IotAnomaly> = {}) {
    this.id = init.id ?? '';
    this.animalId = init.animalId ?? '';
    this.type = init.type ?? 'HEART_RATE_HIGH';
    this.severity = init.severity ?? 'WARNING';
    this.value = init.value ?? 0;
    this.detectedAt = init.detectedAt ?? '';
  }
}

export const ANOMALY_LABEL: Record<AnomalyType, string> = {
  HEART_RATE_HIGH: 'Pulso alto',
  HEART_RATE_LOW: 'Pulso bajo',
  TEMPERATURE_HIGH: 'Temperatura alta',
  TEMPERATURE_LOW: 'Temperatura baja',
};
