import { IotAnomaly } from '../domain/model/iot-anomaly.entity';
import { TelemetryReading } from '../domain/model/telemetry-reading.entity';
import { buildIotReport } from './iot-report';

const NOW = Date.parse('2026-11-24T12:00:00Z');
const hoursAgo = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();
const reading = (animalId: string, heartRate: number, temperature: number, hours: number) =>
  new TelemetryReading({ id: `${animalId}-${hours}`, animalId, heartRate, temperature, recordedAt: hoursAgo(hours) });
const animals = [
  { id: 'a1', earTag: '047', name: 'María', lotName: 'Lote A' },
  { id: 'a2', earTag: '031', name: 'Luna', lotName: 'Lote A' },
];

describe('buildIotReport', () => {
  const readings = [
    reading('a1', 60, 38.5, 0.5),
    reading('a1', 80, 39.5, 2),
    reading('a1', 40, 38.0, 20),
    reading('a1', 99, 41, 30),
  ];
  const anomalies = [
    new IotAnomaly({ id: 'x1', animalId: 'a1', detectedAt: hoursAgo(2) }),
    new IotAnomaly({ id: 'x2', animalId: 'a1', detectedAt: hoursAgo(26) }),
  ];

  it('computes avg, max and min per animal inside the period', () => {
    const [row] = buildIotReport(animals, readings, anomalies, '24h', NOW);

    expect(row.heartRate).toEqual({ avg: 60, max: 80, min: 40 });
    expect(row.temperature?.max).toBe(39.5);
    expect(row.temperature?.min).toBe(38.0);
  });

  it('narrows to the selected period', () => {
    expect(buildIotReport(animals, readings, anomalies, '1h', NOW)[0].heartRate).toEqual({ avg: 60, max: 60, min: 60 });
    expect(buildIotReport(animals, readings, anomalies, '6h', NOW)[0].heartRate?.max).toBe(80);
  });

  it('counts only the anomalies inside the period', () => {
    expect(buildIotReport(animals, readings, anomalies, '24h', NOW)[0].anomalies).toBe(1);
    expect(buildIotReport(animals, readings, anomalies, '1h', NOW)[0].anomalies).toBe(0);
  });

  it('returns null stats for an animal without readings', () => {
    const row = buildIotReport(animals, readings, anomalies, '24h', NOW)[1];

    expect(row.heartRate).toBeNull();
    expect(row.temperature).toBeNull();
    expect(row.anomalies).toBe(0);
  });
});
