import { BaseResource, BaseResponse } from '../../shared/infrastructure/base-response';

/** REST shape of a telemetry sample (future contract for GET /iot/telemetry). */
export interface TelemetryResource extends BaseResource {
  id: string;
  deviceId: string;
  animalId: string;
  heartRate: number;
  temperature: number;
  recordedAt: string;
}

export type TelemetryResponse = TelemetryResource[] & BaseResponse;
