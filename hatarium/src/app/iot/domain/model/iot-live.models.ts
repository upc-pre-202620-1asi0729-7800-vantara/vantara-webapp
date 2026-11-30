import { VitalStatus } from './vital-status';
import { VitalThresholds } from './vital-thresholds';
import { AnomalySeverity, AnomalyType } from './iot-anomaly.entity';

export interface LiveDevice {
  id: number;
  animalId: string;
  serial: string;
  active: boolean;
  status: 'ONLINE' | 'OFFLINE';
  battery: number;
  signal: number;
  lastSeenAt: string | null;
  activatedAt: string;
}
export interface LiveReading {
  heartRate: number;
  temperature: number;
  recordedAt: string;
}
export interface LiveAnomaly {
  id: number;
  animalId: string;
  type: AnomalyType;
  severity: AnomalySeverity;
  value: number;
  detectedAt: string;
  resolvedAt: string | null;
}
export interface AnimalVital {
  animalId: string;
  earTag: string;
  name: string;
  lotId: string;
  lotName: string;
  breed: string;
  device: LiveDevice | null;
  latest: LiveReading | null;
  status: VitalStatus;
  thresholds: VitalThresholds;
  heartRateSeries: number[];
  temperatureSeries: number[];
}