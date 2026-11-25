import { IotAnomaly, AnomalySeverity, AnomalyType } from '../domain/model/iot-anomaly.entity';
import { IotDevice } from '../domain/model/iot-device.entity';
import { TelemetryReading } from '../domain/model/telemetry-reading.entity';
import { VitalRange, VitalThresholds } from '../domain/model/vital-thresholds';
import { VitalStatus } from '../domain/model/vital-status';

/** A reading older than this (simulated ms) counts as "no recent reading". */
export const STALE_READING_MS = 2 * 60 * 1000;

export interface Deviation {
  type: AnomalyType;
  severity: AnomalySeverity;
  value: number;
}

function deviation(value: number, range: VitalRange, high: AnomalyType, low: AnomalyType): Deviation | null {
  if (value > range.max) {
    return { type: high, value, severity: value > range.criticalMax ? 'CRITICAL' : 'WARNING' };
  }
  if (value < range.min) {
    return { type: low, value, severity: value < range.criticalMin ? 'CRITICAL' : 'WARNING' };
  }
  return null;
}

/** Every out-of-range vital in a reading (pulse and temperature are checked independently). */
export function findDeviations(reading: TelemetryReading, thresholds: VitalThresholds): Deviation[] {
  return [
    deviation(reading.heartRate, thresholds.heartRate, 'HEART_RATE_HIGH', 'HEART_RATE_LOW'),
    deviation(reading.temperature, thresholds.temperature, 'TEMPERATURE_HIGH', 'TEMPERATURE_LOW'),
  ].filter((d): d is Deviation => d !== null);
}

/**
 * Turns the latest reading plus thresholds into a status.
 * No device -> NO_DEVICE; offline device or stale/missing reading -> NO_SIGNAL (US030 E02, US044 E02).
 */
export function evaluateVitals(
  device: IotDevice | null | undefined,
  reading: TelemetryReading | null | undefined,
  thresholds: VitalThresholds,
  nowMs: number,
): VitalStatus {
  if (!device) return 'NO_DEVICE';
  if (device.status === 'OFFLINE' || !reading) return 'NO_SIGNAL';
  if (nowMs - Date.parse(reading.recordedAt) > STALE_READING_MS) return 'NO_SIGNAL';

  const found = findDeviations(reading, thresholds);
  if (found.some(d => d.severity === 'CRITICAL')) return 'CRITICAL';
  return found.length > 0 ? 'WARNING' : 'NORMAL';
}

/** Anomalies produced by a reading; an in-range reading produces none (US031). */
export function detectAnomalies(reading: TelemetryReading, thresholds: VitalThresholds): IotAnomaly[] {
  return findDeviations(reading, thresholds).map(
    (d, index) => new IotAnomaly({
      id: `${reading.id}-${index}`,
      animalId: reading.animalId,
      type: d.type,
      severity: d.severity,
      value: d.value,
      detectedAt: reading.recordedAt,
    }),
  );
}
