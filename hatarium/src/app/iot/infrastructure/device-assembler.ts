import { Service } from '@angular/core';
import { BaseAssembler } from '../../shared/infrastructure/base-assembler';
import { IotDevice } from '../domain/model/iot-device.entity';
import { DeviceResource, DevicesResponse } from './devices-response';

/** Maps device REST resources to domain entities and back. */
@Service()
export class DeviceAssembler implements BaseAssembler<IotDevice, DeviceResource, DevicesResponse> {
  toEntityFromResource(resource: DeviceResource): IotDevice {
    return new IotDevice({ ...resource });
  }

  toResourceFromEntity(entity: IotDevice): DeviceResource {
    return {
      id: entity.id, animalId: entity.animalId, serial: entity.serial, status: entity.status,
      battery: entity.battery, signal: entity.signal, lastSeenAt: entity.lastSeenAt,
    };
  }

  toEntitiesFromResponse(response: DevicesResponse): IotDevice[] {
    return response.map(resource => this.toEntityFromResource(resource));
  }
}
