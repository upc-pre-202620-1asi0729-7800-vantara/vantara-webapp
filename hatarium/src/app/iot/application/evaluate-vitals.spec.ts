import { IotDevice } from '../domain/model/iot-device.entity';
import { TelemetryReading } from '../domain/model/telemetry-reading.entity';
import { ADULT_BOVINE_THRESHOLDS } from '../domain/model/vital-thresholds';
import { detectAnomalies, evaluateVitals } from './evaluate-vitals';

const NOW = Date.parse('2026-11-24T12:00:00Z');
const device = new IotDevice({ id: 'd1', animalId: 'a1', status: 'ONLINE' });
const reading = (heartRate: number, temperature: number, at = NOW) =>
  new TelemetryReading({ id: 'r1', deviceId: 'd1', animalId: 'a1', heartRate, temperature, recordedAt: new Date(at).toISOString() });

describe('evaluateVitals', () => {
  it('returns NORMAL when both vitals are in range', () => {
    expect(evaluateVitals(device, reading(60, 38.6), ADULT_BOVINE_THRESHOLDS, NOW)).toBe('NORMAL');
  });

  it('returns WARNING when a vital is out of range but not critical', () => {
    expect(evaluateVitals(device, reading(99, 38.6), ADULT_BOVINE_THRESHOLDS, NOW)).toBe('WARNING');
    expect(evaluateVitals(device, reading(60, 40.0), ADULT_BOVINE_THRESHOLDS, NOW)).toBe('WARNING');
  });

  it('returns CRITICAL when a vital passes the critical limit', () => {
    expect(evaluateVitals(device, reading(120, 38.6), ADULT_BOVINE_THRESHOLDS, NOW)).toBe('CRITICAL');
    expect(evaluateVitals(device, reading(60, 41), ADULT_BOVINE_THRESHOLDS, NOW)).toBe('CRITICAL');
  });

  it('returns NO_DEVICE without a device', () => {
    expect(evaluateVitals(null, reading(60, 38.6), ADULT_BOVINE_THRESHOLDS, NOW)).toBe('NO_DEVICE');
  });

  it('returns NO_SIGNAL for an offline device, a missing reading or a stale reading', () => {
    const offline = new IotDevice({ ...device, status: 'OFFLINE' });
    expect(evaluateVitals(offline, reading(60, 38.6), ADULT_BOVINE_THRESHOLDS, NOW)).toBe('NO_SIGNAL');
    expect(evaluateVitals(device, null, ADULT_BOVINE_THRESHOLDS, NOW)).toBe('NO_SIGNAL');
    expect(evaluateVitals(device, reading(60, 38.6, NOW - 10 * 60 * 1000), ADULT_BOVINE_THRESHOLDS, NOW)).toBe('NO_SIGNAL');
  });
});

describe('detectAnomalies', () => {
  it('generates no anomaly for an in-range reading', () => {
    expect(detectAnomalies(reading(60, 38.6), ADULT_BOVINE_THRESHOLDS)).toEqual([]);
  });

  it('generates one anomaly per out-of-range vital with its severity', () => {
    const anomalies = detectAnomalies(reading(120, 40.0), ADULT_BOVINE_THRESHOLDS);

    expect(anomalies.map(a => [a.type, a.severity])).toEqual([
      ['HEART_RATE_HIGH', 'CRITICAL'],
      ['TEMPERATURE_HIGH', 'WARNING'],
    ]);
    expect(anomalies[0].animalId).toBe('a1');
  });

  it('detects low values', () => {
    expect(detectAnomalies(reading(35, 38.6), ADULT_BOVINE_THRESHOLDS)[0].type).toBe('HEART_RATE_LOW');
  });
});
