import { AnomalySeverity, AnomalyType } from '../domain/model/iot-anomaly.entity';
import { VitalStatus } from '../domain/model/vital-status';
import { ReportPeriod } from '../application/iot-report';

export interface DeviceResource {
  id: number; animalId: string; serial: string; active: boolean;
  status: 'ONLINE' | 'OFFLINE'; battery: number; signal: number;
  lastSeenAt: string | null; activatedAt: string;
}
export interface ReadingResource { heartRate: number; temperature: number; recordedAt: string; }
export interface AnomalyResource {
  id: number; animalId: string; type: AnomalyType; severity: AnomalySeverity;
  value: number; detectedAt: string; resolvedAt: string | null;
}
export interface ThresholdsResource {
  heartRate: { min: number; max: number; criticalMin: number; criticalMax: number };
  temperature: { min: number; max: number; criticalMin: number; criticalMax: number };
}
export interface AnimalResource {
  animalId: string; earTag: string; name: string; lotId: string; lotName: string; breed: string;
  ageGroup: 'ADULT' | 'CALF'; device: DeviceResource | null; latest: ReadingResource | null;
  status: VitalStatus; thresholds: ThresholdsResource;
}
export interface MonitorAnimalResource extends AnimalResource { heartRateSeries: number[]; temperatureSeries: number[]; }
export interface VitalsResource {
  summary: { monitored: number; normal: number; warning: number; critical: number; noSignal: number };
  animals: MonitorAnimalResource[]; generatedAt: string;
}
export interface DetailResource extends AnimalResource { readings: ReadingResource[]; recentAnomalies: AnomalyResource[]; }
export interface ReportResource {
  period: ReportPeriod; from: string; to: string;
  rows: { animalId: string; earTag: string; name: string; lotName: string;
    heartRate: { avg: number; max: number; min: number } | null;
    temperature: { avg: number; max: number; min: number } | null;
    sampleCount: number; anomalies: number }[];
}