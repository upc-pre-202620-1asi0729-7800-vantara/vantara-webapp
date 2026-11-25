import { BaseResource, BaseResponse } from '../../shared/infrastructure/base-response';

/** REST shape of an IoT device (future contract for GET /iot/devices). */
export interface DeviceResource extends BaseResource {
  id: string;
  animalId: string;
  serial: string;
  status: 'ONLINE' | 'OFFLINE';
  battery: number;
  signal: number;
  lastSeenAt: string;
}

export type DevicesResponse = DeviceResource[] & BaseResponse;
