import { Service, computed, effect, inject, signal, untracked } from '@angular/core';
import { LivestockStore } from '../../livestock-management/application/livestock-store';
import { Animal } from '../../livestock-management/domain/model/animal.entity';
import { AnomalyType, IotAnomaly } from '../domain/model/iot-anomaly.entity';
import { IotDevice } from '../domain/model/iot-device.entity';
import { TelemetryReading } from '../domain/model/telemetry-reading.entity';
import { VitalThresholds, thresholdsFor } from '../domain/model/vital-thresholds';
import { VitalStatus } from '../domain/model/vital-status';
import { IotApi } from '../infrastructure/iot-api';
import { Scenario, SimSpeed } from '../infrastructure/telemetry-simulator';
import { detectAnomalies, evaluateVitals } from './evaluate-vitals';
import { IotReportRow, ReportPeriod, buildIotReport } from './iot-report';
import { summarizeStatuses } from './iot-summary';

/** Collars handed out in the simulation (the rest of the herd shows "sin dispositivo"). */
const MONITORED_LIMIT = 12;
/** Readings kept per animal (about 24 h of 10-minute samples plus the live backlog). */
const MAX_READINGS_PER_ANIMAL = 1800;
/** Points shown in the sparklines. */
const SPARKLINE_POINTS = 40;

export type StatusFilter = VitalStatus | 'ALL';

/** Everything a card or row needs about one animal. */
export interface AnimalVital {
  animalId: string;
  earTag: string;
  name: string;
  lotId: string;
  lotName: string;
  breed: string;
  device: IotDevice | null;
  latest: TelemetryReading | null;
  status: VitalStatus;
  thresholds: VitalThresholds;
  heartRateSeries: number[];
  temperatureSeries: number[];
}

/**
 * Application store for the IoT bounded context. Presentation only talks to
 * this store; the simulator sits behind `IotApi`.
 *
 * Integration point with `notifications` (not implemented yet): every
 * critical entry in `anomalies` should become a HEALTH_ALERT with
 * relatedEntityType 'Animal' and relatedEntityId = anomaly.animalId.
 */
@Service()
export class IotStore {
  private readonly api = inject(IotApi);
  private readonly livestock = inject(LivestockStore);

  private readonly devicesSignal = signal<IotDevice[]>([]);
  private readonly readingsSignal = signal<Record<string, TelemetryReading[]>>({});
  private readonly anomaliesSignal = signal<IotAnomaly[]>([]);
  private readonly clockSignal = signal(Date.now());
  private readonly speedSignal = signal<SimSpeed>(1);
  private readonly pausedSignal = signal(false);
  private readonly lastSimulatedSignal = signal<string | null>(null);

  private readonly activeTypes = new Map<string, Set<AnomalyType>>();
  private connected = false;
  private timer: ReturnType<typeof setInterval> | null = null;

  readonly searchQuery = signal('');
  readonly lotFilter = signal('ALL');
  readonly statusFilter = signal<StatusFilter>('ALL');

  readonly devices = this.devicesSignal.asReadonly();
  readonly anomalies = this.anomaliesSignal.asReadonly();
  readonly clockMs = this.clockSignal.asReadonly();
  readonly speed = this.speedSignal.asReadonly();
  readonly paused = this.pausedSignal.asReadonly();
  readonly lastSimulated = this.lastSimulatedSignal.asReadonly();
  readonly lots = computed(() => this.livestock.lots());

  /** Flat list of readings (used by the report). */
  readonly readings = computed(() => Object.values(this.readingsSignal()).flat());

  /** One entry per animal that has a device, plus those without. */
  readonly vitals = computed<AnimalVital[]>(() => {
    const lots = new Map(this.livestock.lots().map(lot => [lot.id, lot.name]));
    const devices = new Map(this.devicesSignal().map(device => [device.animalId, device]));
    const readings = this.readingsSignal();
    const now = this.clockSignal();

    return this.livestock.animals().map(animal => {
      const device = devices.get(animal.id) ?? null;
      const own = readings[animal.id] ?? [];
      const latest = own.length > 0 ? own[own.length - 1] : null;
      const thresholds = thresholdsFor(animal.species, animal.isCalf());
      const recent = own.slice(-SPARKLINE_POINTS);
      return {
        animalId: animal.id,
        earTag: animal.earTag,
        name: animal.name,
        lotId: animal.lotId,
        lotName: lots.get(animal.lotId) ?? '—',
        breed: animal.breed,
        device,
        latest,
        status: evaluateVitals(device, latest, thresholds, now),
        thresholds,
        heartRateSeries: recent.map(reading => reading.heartRate),
        temperatureSeries: recent.map(reading => reading.temperature),
      };
    });
  });

  /** Animals with a collar, sorted by ear tag. */
  readonly monitored = computed(() =>
    this.vitals().filter(vital => vital.device).sort((a, b) => a.earTag.localeCompare(b.earTag, 'es', { numeric: true })));

  readonly withoutDevice = computed(() => this.vitals().filter(vital => !vital.device));
  readonly summary = computed(() => summarizeStatuses(this.vitals().map(vital => vital.status)));
  readonly attention = computed(() =>
    this.monitored().filter(vital => vital.status === 'CRITICAL' || vital.status === 'WARNING')
      .sort((a, b) => Number(b.status === 'CRITICAL') - Number(a.status === 'CRITICAL')));
  readonly critical = computed(() => this.monitored().filter(vital => vital.status === 'CRITICAL'));

  /** Monitored animals matching the search, lot and status filters. */
  readonly filtered = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const lot = this.lotFilter();
    const status = this.statusFilter();
    return this.monitored().filter(vital =>
      (!query || vital.earTag.toLowerCase().includes(query) || vital.name.toLowerCase().includes(query))
      && (lot === 'ALL' || vital.lotId === lot)
      && (status === 'ALL' || vital.status === status));
  });

  constructor() {
    effect(() => {
      const animals = this.livestock.animals();
      if (animals.length > 0 && !this.connected) untracked(() => this.connect(animals));
    });
  }

  /** Loads herd data and starts the simulated clock (safe to call repeatedly). */
  start(): void {
    this.livestock.loadAnimals();
    this.livestock.loadLots();
    if (!this.timer) this.timer = setInterval(() => this.tick(), 1000);
  }

  setSpeed(speed: SimSpeed): void {
    this.speedSignal.set(speed);
    this.api.setSpeed(speed);
  }

  togglePaused(): void {
    const paused = !this.pausedSignal();
    this.pausedSignal.set(paused);
    this.api.setPaused(paused);
  }

  /** Forces an anomaly on a healthy animal to demo US031 live. */
  simulateAnomaly(animalId?: string): void {
    const target = animalId
      ? this.monitored().find(vital => vital.animalId === animalId)
      : this.monitored().find(vital => vital.status === 'NORMAL');
    if (!target) return;
    const scenario: Scenario = Number(target.earTag.replace(/\D/g, '')) % 2 === 0 ? 'FEVER' : 'TACHYCARDIA';
    if (this.api.triggerScenario(target.animalId, scenario)) {
      this.lastSimulatedSignal.set(`#${target.earTag} ${target.name}`);
    }
  }

  report(period: ReportPeriod): IotReportRow[] {
    return buildIotReport(
      this.monitored().map(vital => ({ id: vital.animalId, earTag: vital.earTag, name: vital.name, lotName: vital.lotName })),
      this.readings(), this.anomaliesSignal(), period, this.clockSignal());
  }

  vitalOf(animalId: string): AnimalVital | undefined {
    return this.vitals().find(vital => vital.animalId === animalId);
  }

  readingsOf(animalId: string): TelemetryReading[] {
    return this.readingsSignal()[animalId] ?? [];
  }

  anomaliesOf(animalId: string): IotAnomaly[] {
    return this.anomaliesSignal().filter(anomaly => anomaly.animalId === animalId);
  }

  private connect(animals: Animal[]): void {
    this.connected = true;
    const sample = [...animals]
      .sort((a, b) => a.earTag.localeCompare(b.earTag, 'es', { numeric: true }))
      .slice(0, MONITORED_LIMIT);
    this.api.connect(sample.map(animal => ({ id: animal.id, earTag: animal.earTag, isCalf: animal.isCalf() })))
      .subscribe(snapshot => {
        const byAnimal: Record<string, TelemetryReading[]> = {};
        this.devicesSignal.set(snapshot.devices);
        this.clockSignal.set(snapshot.nowMs);
        this.ingest(snapshot.history, byAnimal);
        this.readingsSignal.set(byAnimal);
      });
  }

  private tick(): void {
    if (!this.connected || this.pausedSignal()) return;
    const { readings, nowMs } = this.api.poll();
    const byAnimal = { ...this.readingsSignal() };
    this.ingest(readings, byAnimal);
    this.readingsSignal.set(byAnimal);
    this.clockSignal.set(nowMs);
  }

  /** Appends readings and records one anomaly per episode (not one per sample). */
  private ingest(readings: TelemetryReading[], target: Record<string, TelemetryReading[]>): void {
    const animals = new Map(this.livestock.animals().map(animal => [animal.id, animal]));
    const found: IotAnomaly[] = [];
    const touched = new Set<string>();

    for (const reading of readings) {
      const list = target[reading.animalId] ?? [];
      if (!touched.has(reading.animalId)) {
        target[reading.animalId] = list.slice(-MAX_READINGS_PER_ANIMAL);
        touched.add(reading.animalId);
      }
      target[reading.animalId].push(reading);

      const animal = animals.get(reading.animalId);
      const thresholds = thresholdsFor(animal?.species ?? '', animal?.isCalf() ?? false);
      const current = detectAnomalies(reading, thresholds);
      const active = this.activeTypes.get(reading.animalId) ?? new Set<AnomalyType>();
      found.push(...current.filter(anomaly => !active.has(anomaly.type)));
      this.activeTypes.set(reading.animalId, new Set(current.map(anomaly => anomaly.type)));
    }

    if (found.length > 0) this.anomaliesSignal.update(existing => [...existing, ...found]);
  }
}
