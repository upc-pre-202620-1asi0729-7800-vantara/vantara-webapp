import { Service } from '@angular/core';
import { BaseAssembler } from '../../shared/infrastructure/base-assembler';
import { TelemetryReading } from '../domain/model/telemetry-reading.entity';
import { TelemetryResource, TelemetryResponse } from './telemetry-response';

/** Maps telemetry REST resources to domain entities and back. */
@Service()
export class TelemetryAssembler implements BaseAssembler<TelemetryReading, TelemetryResource, TelemetryResponse> {
  toEntityFromResource(resource: TelemetryResource): TelemetryReading {
    return new TelemetryReading({ ...resource });
  }

  toResourceFromEntity(entity: TelemetryReading): TelemetryResource {
    return {
      id: entity.id, deviceId: entity.deviceId, animalId: entity.animalId,
      heartRate: entity.heartRate, temperature: entity.temperature, recordedAt: entity.recordedAt,
    };
  }

  toEntitiesFromResponse(response: TelemetryResponse): TelemetryReading[] {
    return response.map(resource => this.toEntityFromResource(resource));
  }
}
