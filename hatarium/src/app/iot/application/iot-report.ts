import { IotAnomaly } from '../domain/model/iot-anomaly.entity';
import { TelemetryReading } from '../domain/model/telemetry-reading.entity';

export type ReportPeriod = '1h' | '6h' | '24h';

export const REPORT_PERIOD_HOURS: Record<ReportPeriod, number> = { '1h': 1, '6h': 6, '24h': 24 };
export const REPORT_PERIOD_LABEL: Record<ReportPeriod, string> = {
  '1h': 'Última hora',
  '6h': 'Últimas 6 h',
  '24h': 'Últimas 24 h',
};

export interface MetricStats {
  avg: number;
  max: number;
  min: number;
}

/** One report row: stats per animal over the selected period. */
export interface IotReportRow {
  animalId: string;
  earTag: string;
  name: string;
  lotName: string;
  heartRate: MetricStats | null;
  temperature: MetricStats | null;
  anomalies: number;
  sampleCount: number;
}

export interface ReportAnimal {
  id: string;
  earTag: string;
  name: string;
  lotName: string;
}

function stats(values: number[]): MetricStats | null {
  if (values.length === 0) return null;
  const sum = values.reduce((total, value) => total + value, 0);
  return { avg: sum / values.length, max: Math.max(...values), min: Math.min(...values) };
}

/** Builds avg/max/min of pulse and temperature plus the anomaly count per animal (US044). */
export function buildIotReport(
  animals: ReportAnimal[],
  readings: TelemetryReading[],
  anomalies: IotAnomaly[],
  period: ReportPeriod,
  nowMs: number,
): IotReportRow[] {
  const since = nowMs - REPORT_PERIOD_HOURS[period] * 3_600_000;
  const inPeriod = (iso: string) => {
    const time = Date.parse(iso);
    return time >= since && time <= nowMs;
  };

  return animals.map(animal => {
    const own = readings.filter(r => r.animalId === animal.id && inPeriod(r.recordedAt));
    return {
      animalId: animal.id,
      earTag: animal.earTag,
      name: animal.name,
      lotName: animal.lotName,
      heartRate: stats(own.map(r => r.heartRate)),
      temperature: stats(own.map(r => r.temperature)),
      sampleCount: own.length,
      anomalies: anomalies.filter(a => a.animalId === animal.id && inPeriod(a.detectedAt)).length,
    };
  });
}
