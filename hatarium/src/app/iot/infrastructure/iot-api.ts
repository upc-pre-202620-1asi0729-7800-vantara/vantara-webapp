import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { Service, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { IotDevice } from '../domain/model/iot-device.entity';
import { TelemetryReading } from '../domain/model/telemetry-reading.entity';
import { DeviceAssembler } from './device-assembler';
import { TelemetryAssembler } from './telemetry-assembler';
import { Scenario, SimSpeed, SimulatedAnimal, TelemetrySimulator } from './telemetry-simulator';

export interface IotSnapshot {
  devices: IotDevice[];
  history: TelemetryReading[];
  nowMs: number;
}

/**
 * Port to the IoT data source. Today it reads from the telemetry simulator;
 * when the backend exists only this adapter changes and the UI is untouched.
 * Devices and readings go through the assemblers, like a real REST response.
 */
@Service()
export class IotApi {
  private readonly http = inject(HttpClient);

  activateDevice(animalId: string): Observable<unknown> {
    return this.http.put(environment.vantaraBackendBaseUrl + '/iot/devices/' + encodeURIComponent(animalId), {});
  }

  private readonly deviceAssembler = inject(DeviceAssembler);
  private readonly telemetryAssembler = inject(TelemetryAssembler);
  private simulator: TelemetrySimulator | null = null;

  /** Links devices to the animals and returns their history. */
  connect(animals: SimulatedAnimal[]): Observable<IotSnapshot> {
    this.simulator = new TelemetrySimulator(Date.now());
    const devices = this.deviceAssembler.toEntitiesFromResponse(
      this.simulator.provision(animals).map(device => this.deviceAssembler.toResourceFromEntity(device)) as never,
    );
    const history = this.telemetryAssembler.toEntitiesFromResponse(
      this.simulator.history().map(reading => this.telemetryAssembler.toResourceFromEntity(reading)) as never,
    );
    return of({ devices, history, nowMs: this.simulator.nowMs });
  }

  /** Next batch of readings and the simulated time (empty while paused). */
  poll(): { readings: TelemetryReading[]; nowMs: number } {
    if (!this.simulator) return { readings: [], nowMs: Date.now() };
    const readings = this.simulator.tick();
    return { readings, nowMs: this.simulator.nowMs };
  }

  setSpeed(speed: SimSpeed): void { this.simulator?.setSpeed(speed); }
  setPaused(paused: boolean): void { paused ? this.simulator?.pause() : this.simulator?.resume(); }
  triggerScenario(animalId: string, scenario: Scenario): boolean {
    return this.simulator?.triggerScenario(animalId, scenario) ?? false;
  }
}
