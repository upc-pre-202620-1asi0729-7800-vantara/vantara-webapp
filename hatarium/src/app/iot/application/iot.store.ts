import { Service, computed, inject, signal } from '@angular/core';
import { Subscription, EMPTY, catchError, exhaustMap, timer } from 'rxjs';
import { IotApi } from '../infrastructure/iot-api';
import { IotDevice } from '../domain/model/iot-device.entity';
import { IotAnomaly } from '../domain/model/iot-anomaly.entity';
import { TelemetryReading } from '../domain/model/telemetry-reading.entity';
import { VitalThresholds } from '../domain/model/vital-thresholds';
import { VitalStatus } from '../domain/model/vital-status';
import { IotSummary } from './iot-summary';

export type StatusFilter = VitalStatus | 'ALL';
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

@Service()
export class IotStore {
  private readonly api = inject(IotApi);
  private polling: Subscription | null = null;
  private detailSubscription: Subscription | null = null;
  private detailId: string | null = null;
  private users = 0;
  private readonly vitalsSignal = signal<AnimalVital[]>([]);
  private readonly summarySignal = signal<IotSummary>({ monitored: 0, normal: 0, warning: 0, critical: 0, noSignal: 0 });
  private readonly readingsSignal = signal<TelemetryReading[]>([]);
  private readonly anomaliesSignal = signal<IotAnomaly[]>([]);
  private readonly clockSignal = signal(Date.now());
  private readonly pausedSignal = signal(false);
  private readonly lastSimulatedSignal = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly detailError = signal<string | null>(null);
  readonly searchQuery = signal('');
  readonly lotFilter = signal('ALL');
  readonly statusFilter = signal<StatusFilter>('ALL');
  readonly paused = this.pausedSignal.asReadonly();
  readonly clockMs = this.clockSignal.asReadonly();
  readonly lastSimulated = this.lastSimulatedSignal.asReadonly();
  readonly vitals = this.vitalsSignal.asReadonly();
  readonly summary = this.summarySignal.asReadonly();
  readonly monitored = computed(() => this.vitals().filter(v => v.status !== 'NO_DEVICE' && v.device));
  readonly withoutDevice = computed(() => this.vitals().filter(v => v.status === 'NO_DEVICE'));
  readonly attention = computed(() => this.monitored().filter(v => v.status === 'CRITICAL' || v.status === 'WARNING'));
  readonly critical = computed(() => this.monitored().filter(v => v.status === 'CRITICAL'));
  readonly lots = computed(() => Array.from(new Map(this.vitals().filter(v => v.lotId).map(v => [v.lotId, { id: v.lotId, name: v.lotName }])).values()));
  readonly filtered = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    return this.monitored().filter(v => (!q || v.earTag.toLowerCase().includes(q) || v.name.toLowerCase().includes(q))
      && (this.lotFilter() === 'ALL' || v.lotId === this.lotFilter())
      && (this.statusFilter() === 'ALL' || v.status === this.statusFilter()));
  });

  start(): void {
    this.users++;
    if (!this.polling) this.startPolling();
  }
  stop(): void {
    this.users = Math.max(0, this.users - 1);
    if (!this.users) {
      this.polling?.unsubscribe();
      this.polling = null;
      this.closeDetail();
    }
  }
  togglePaused(): void {
    this.pausedSignal.update(value => !value);
    if (!this.paused() && this.users) {
      this.polling?.unsubscribe();
      this.startPolling();
    }
  }
  openDetail(id: string): void {
    this.detailId = id;
    this.readingsSignal.set([]);
    this.anomaliesSignal.set([]);
    this.refreshDetail();
  }
  closeDetail(): void {
    this.detailSubscription?.unsubscribe();
    this.detailSubscription = null;
    this.detailId = null;
  }
  vitalOf(id: string): AnimalVital | undefined { return this.vitals().find(v => v.animalId === id); }
  readingsOf(id: string): TelemetryReading[] { return this.detailId === id ? this.readingsSignal() : []; }
  anomaliesOf(id: string): IotAnomaly[] { return this.detailId === id ? this.anomaliesSignal() : []; }
  simulateAnomaly(): void {
    const target = this.monitored().find(v => v.status === 'NORMAL');
    if (!target) return;
    this.api.simulate(target.animalId).subscribe({
      next: () => { this.lastSimulatedSignal.set('#' + target.earTag + ' ' + target.name); this.error.set(null); },
      error: () => this.error.set('No se pudo simular la anomalía. Comprueba que la simulación esté habilitada en el servidor.'),
    });
  }
  private startPolling(): void {
    this.polling = timer(0, 5000).pipe(
      exhaustMap(() => this.paused() ? EMPTY : this.api.vitals().pipe(
        catchError(() => { this.error.set('No se pudo actualizar el monitoreo IoT. Revisa tu conexión o sesión.'); return EMPTY; }),
      )),
    ).subscribe(snapshot => {
      this.vitalsSignal.set(snapshot.animals);
      this.summarySignal.set(snapshot.summary);
      this.clockSignal.set(Date.parse(snapshot.generatedAt));
      this.error.set(null);
      if (this.detailId) this.refreshDetail();
    });
  }
  private refreshDetail(): void {
    if (!this.detailId || this.detailSubscription && !this.detailSubscription.closed) return;
    const id = this.detailId;
    this.detailSubscription = this.api.detail(id).subscribe({
      next: detail => {
        if (this.detailId !== id) return;
        this.readingsSignal.set(detail.readings);
        this.anomaliesSignal.set(detail.recentAnomalies);
        this.detailError.set(null);
      },
      error: () => this.detailError.set('No se pudo cargar el detalle y el historial del animal.'),
    });
  }
}