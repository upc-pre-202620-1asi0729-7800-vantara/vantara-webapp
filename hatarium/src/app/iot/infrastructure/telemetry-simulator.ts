import { IotDevice } from '../domain/model/iot-device.entity';
import { TelemetryReading } from '../domain/model/telemetry-reading.entity';

export type SimSpeed = 1 | 2 | 4 | 8;
export const SIM_SPEEDS: SimSpeed[] = [1, 2, 4, 8];
export type Scenario = 'FEVER' | 'TACHYCARDIA' | 'NO_SIGNAL';

export interface SimulatedAnimal {
  id: string;
  earTag: string;
  isCalf: boolean;
}

/** Simulated milliseconds that pass on each tick at 1x. */
export const TICK_SIM_MS = 1000;
/** Readings already available when the simulation starts, one per simulated second. */
const LIVE_BACKLOG = 60;
/** History granularity: one reading every 10 simulated minutes. */
const HISTORY_STEP_MS = 10 * 60 * 1000;

interface Profile {
  device: IotDevice;
  baseHeartRate: number;
  baseTemperature: number;
  phase: number;
  /** Probability that a history sample is a spike (drives the report anomalies). */
  spikeRate: number;
  scenario: Scenario | null;
  scenarioTicks: number;
}

/** Deterministic pseudo random generator so the demo data is reproducible. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/**
 * Simulated collar network: a clock with speed and pause, noise, history and
 * scenarios (fever, tachycardia, no signal). It never touches Angular, so it
 * can be swapped for a real backend behind `IotApi`.
 */
export class TelemetrySimulator {
  private clockMs: number;
  private speedValue: SimSpeed = 1;
  private pausedValue = false;
  private readonly random: () => number;
  private readonly profiles = new Map<string, Profile>();

  constructor(startMs: number, seed = 20261124) {
    this.clockMs = startMs;
    this.random = mulberry32(seed);
  }

  get nowMs(): number { return this.clockMs; }
  get speed(): SimSpeed { return this.speedValue; }
  get paused(): boolean { return this.pausedValue; }

  setSpeed(speed: SimSpeed): void { this.speedValue = speed; }
  pause(): void { this.pausedValue = true; }
  resume(): void { this.pausedValue = false; }

  /**
   * Links a collar to each animal. The preset by position gives the demo a
   * mix of states: mostly normal, one in warning and one offline.
   */
  provision(animals: SimulatedAnimal[]): IotDevice[] {
    this.profiles.clear();
    return animals.map((animal, index) => {
      const warning = index === 2;
      const offline = index === 11;
      const device = new IotDevice({
        id: `dev-${animal.id}`,
        animalId: animal.id,
        serial: `COL-${animal.earTag.padStart(4, '0')}`,
        status: offline ? 'OFFLINE' : 'ONLINE',
        battery: offline ? 8 : Math.round(45 + this.random() * 50),
        signal: offline ? 0 : Math.round(60 + this.random() * 40),
        lastSeenAt: new Date(this.clockMs).toISOString(),
      });
      this.profiles.set(animal.id, {
        device,
        baseHeartRate: animal.isCalf ? 92 + this.random() * 10 : warning ? 94 : 54 + this.random() * 14,
        baseTemperature: animal.isCalf ? 39 + this.random() * 0.2 : warning ? 39.9 : 38.3 + this.random() * 0.4,
        phase: this.random() * Math.PI * 2,
        spikeRate: warning ? 0.04 : index % 4 === 3 ? 0.03 : index % 5 === 4 ? 0.01 : 0,
        scenario: null,
        scenarioTicks: 0,
      });
      return device;
    });
  }

  /** 24 h of 10-minute samples plus a one-second backlog so sparklines start filled. */
  history(): TelemetryReading[] {
    const readings: TelemetryReading[] = [];
    const end = this.clockMs - LIVE_BACKLOG * TICK_SIM_MS;
    for (const profile of this.profiles.values()) {
      if (profile.device.status === 'OFFLINE') continue;
      for (let time = end - 24 * 3_600_000; time < end; time += HISTORY_STEP_MS) {
        const spike = this.random() < profile.spikeRate;
        readings.push(this.sample(profile, time, spike ? 'SPIKE' : null));
      }
      for (let step = LIVE_BACKLOG; step > 0; step--) {
        readings.push(this.sample(profile, this.clockMs - step * TICK_SIM_MS, null));
      }
    }
    return readings;
  }

  /** Advances the clock and returns the new readings. Paused: the clock and readings stay still. */
  tick(): TelemetryReading[] {
    if (this.pausedValue) return [];
    this.clockMs += TICK_SIM_MS * this.speedValue;
    const readings: TelemetryReading[] = [];
    for (const profile of this.profiles.values()) {
      if (profile.device.status === 'OFFLINE') continue;
      const scenario = profile.scenario;
      if (profile.scenarioTicks > 0 && --profile.scenarioTicks === 0) profile.scenario = null;
      if (scenario === 'NO_SIGNAL') continue;
      readings.push(this.sample(profile, this.clockMs, scenario));
    }
    return readings;
  }

  /** Forces a scenario on an animal for a number of ticks (used to demo US031 live). */
  triggerScenario(animalId: string, scenario: Scenario, ticks = 25): boolean {
    const profile = this.profiles.get(animalId);
    if (!profile || profile.device.status === 'OFFLINE') return false;
    profile.scenario = scenario;
    profile.scenarioTicks = ticks;
    return true;
  }

  private sample(profile: Profile, timeMs: number, mode: Scenario | 'SPIKE' | null): TelemetryReading {
    const wave = Math.sin(timeMs / 20000 + profile.phase);
    let heartRate = profile.baseHeartRate + wave * 3 + (this.random() - 0.5) * 4;
    let temperature = profile.baseTemperature + wave * 0.1 + (this.random() - 0.5) * 0.1;

    if (mode === 'TACHYCARDIA') {
      heartRate = 116 + this.random() * 8;
    } else if (mode === 'FEVER') {
      temperature = 40.8 + this.random() * 0.4;
      heartRate += 14;
    } else if (mode === 'SPIKE') {
      heartRate += 28 + this.random() * 8;
      temperature += 0.6 + this.random() * 0.2;
    }

    return new TelemetryReading({
      id: `r-${profile.device.animalId}-${timeMs}`,
      deviceId: profile.device.id,
      animalId: profile.device.animalId,
      heartRate: Math.round(heartRate),
      temperature: round1(temperature),
      recordedAt: new Date(timeMs).toISOString(),
    });
  }
}
