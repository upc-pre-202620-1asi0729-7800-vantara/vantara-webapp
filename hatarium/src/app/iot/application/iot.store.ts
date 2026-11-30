import { HttpErrorResponse } from '@angular/common/http';
import { Service, computed, effect, inject, signal } from '@angular/core';
import { EMPTY, Subscription, catchError, exhaustMap, finalize, timer } from 'rxjs';
import { IamStore } from '../../iam/application/iam.store';
import { IotApi } from '../infrastructure/iot-api';
import { AnimalVital, LiveAnomaly, LiveReading } from '../domain/model/iot-live.models';
import { VitalStatus } from '../domain/model/vital-status';
import { IotSummary } from './iot-summary';

export type { AnimalVital } from '../domain/model/iot-live.models';
export type StatusFilter = VitalStatus | 'ALL';
const emptySummary = (): IotSummary => ({ monitored: 0, normal: 0, warning: 0, critical: 0, noSignal: 0 });

@Service()
export class IotStore {
  private readonly api = inject(IotApi);
  private readonly iam = inject(IamStore);
  private owner = this.iam.currentAccount();
  private readonly ownerSignal = signal(this.owner);
  private polling: Subscription | null = null;
  private detailSubscription: Subscription | null = null;
  private simulationSubscription: Subscription | null = null;
  private detailId: string | null = null;
  private users = 0;
  private readonly vitalsSignal = signal<AnimalVital[]>([]);
  private readonly summarySignal = signal<IotSummary>(emptySummary());
  private readonly detailVitalSignal = signal<AnimalVital | null>(null);
  private readonly readingsSignal = signal<LiveReading[]>([]);
  private readonly anomaliesSignal = signal<LiveAnomaly[]>([]);
  private readonly clockSignal = signal<number | null>(null);
  private readonly pausedSignal = signal(false);
  private readonly lastSimulatedSignal = signal<string | null>(null);
  private readonly selectedSimulationId = signal('');
  readonly simulationLoading = signal(false);
  readonly simulationError = signal<string | null>(null);
  private readonly sameSession = computed(() => !!this.iam.currentAccount() && this.iam.currentAccount() === this.ownerSignal());
  readonly error = signal<string | null>(null);
  readonly detailError = signal<string | null>(null);
  readonly detailLoading = signal(false);
  readonly searchQuery = signal('');
  readonly lotFilter = signal('ALL');
  readonly statusFilter = signal<StatusFilter>('ALL');
  readonly paused = this.pausedSignal.asReadonly();
  readonly clockMs = computed(() => this.sameSession() ? this.clockSignal() : null);
  readonly lastSimulated = computed(() => this.sameSession() ? this.lastSimulatedSignal() : null);
  readonly vitals = computed(() => this.sameSession() ? this.vitalsSignal() : []);
  readonly summary = computed(() => this.sameSession() ? this.summarySignal() : emptySummary());
  readonly monitored = computed(() => this.vitals().filter(v => v.status !== 'NO_DEVICE' && v.device));
  readonly simulationAnimals = computed(() => this.vitals().filter(v => v.device?.active === true && typeof v.animalId === 'string' && !!v.animalId.trim()));
  readonly selectedSimulationAnimal = computed(() => this.simulationAnimals().some(v => v.animalId === this.selectedSimulationId()) ? this.selectedSimulationId() : '');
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

  constructor() {
    effect(() => {
      const account = this.iam.currentAccount();
      if (account !== this.owner) this.changeSession(account);
    });
  }

  start(): void {
    this.syncSession();
    this.users++;
    if (!this.polling && this.owner && !this.paused()) this.startPolling();
  }
  stop(): void {
    this.users = Math.max(0, this.users - 1);
    if (!this.users) {
      this.cancelRequests();
      this.detailId = null;
    }
  }
  togglePaused(): void {
    this.syncSession();
    this.pausedSignal.update(value => !value);
    if (this.paused()) {
      this.cancelRequests(false);
    } else if (this.users && this.owner) {
      this.startPolling();
      if (this.detailId) this.refreshDetail();
    }
  }
  openDetail(id: string): void {
    this.syncSession();
    this.detailSubscription?.unsubscribe();
    this.detailSubscription = null;
    this.detailId = id;
    this.clearDetail();
    this.detailLoading.set(true);
    if (!this.paused() && this.owner) this.refreshDetail();
  }
  closeDetail(): void {
    this.detailSubscription?.unsubscribe();
    this.detailSubscription = null;
    this.detailId = null;
    this.clearDetail();
  }
  vitalOf(id: string): AnimalVital | undefined {
    return this.sameSession() && this.detailId === id ? this.detailVitalSignal() ?? undefined : undefined;
  }
  readingsOf(id: string): LiveReading[] { return this.sameSession() && this.detailId === id ? this.readingsSignal() : []; }
  anomaliesOf(id: string): LiveAnomaly[] { return this.sameSession() && this.detailId === id ? this.anomaliesSignal() : []; }
  selectSimulationAnimal(animalId: string): void {
    if (this.simulationLoading()) return;
    this.selectedSimulationId.set(animalId);
    this.simulationError.set(null);
    this.lastSimulatedSignal.set(null);
  }
  simulateAnomaly(): void {
    this.syncSession();
    if (this.simulationLoading()) return;
    this.lastSimulatedSignal.set(null);
    this.simulationError.set(null);
    if (!this.owner) {
      this.simulationError.set('Inicia sesión para solicitar una simulación.');
      return;
    }
    const target = this.simulationAnimals().find(v => v.animalId === this.selectedSimulationAnimal());
    if (!target || !target.animalId.trim()) {
      this.simulationError.set('Selecciona un animal con collar IoT activo e identificador válido.');
      return;
    }
    const owner = this.owner;
    this.simulationLoading.set(true);
    this.simulationSubscription = this.api.simulate(target.animalId).pipe(
      finalize(() => this.simulationLoading.set(false)),
    ).subscribe({
      next: () => {
        if (this.isCurrent(owner)) this.lastSimulatedSignal.set('#' + target.earTag + ' ' + target.name);
      },
      error: (error: unknown) => {
        if (this.isCurrent(owner)) this.simulationError.set(this.simulationErrorMessage(error));
      },
    });
  }
  private simulationErrorMessage(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) return 'No se pudo solicitar la simulación.';
    const detail = typeof error.error?.message === 'string' ? error.error.message.trim() : '';
    const reason: Record<number, string> = {
      0: 'No se pudo conectar con el servidor.',
      400: 'La solicitud de simulación no es válida.',
      401: 'La sesión expiró o no está autorizada.',
      403: 'No tienes permiso para simular en este animal.',
      404: 'La simulación no está habilitada o el animal no tiene un collar activo autorizado.',
    };
    const fallback = error.status >= 500 ? 'El servidor no pudo procesar la simulación.' : 'No se pudo solicitar la simulación.';
    const message = reason[error.status] ?? fallback;
    return detail ? message + ' ' + detail : message;
  }
  private startPolling(): void {
    if (this.polling || !this.owner) return;
    const owner = this.owner;
    this.polling = timer(0, 5000).pipe(exhaustMap(() => this.api.vitals().pipe(
      catchError(() => {
        if (this.isCurrent(owner) && !this.paused()) {
          this.vitalsSignal.set([]);
          this.summarySignal.set(emptySummary());
          this.clockSignal.set(null);
          this.error.set('No se pudo actualizar el monitoreo IoT. Revisa tu conexión o sesión.');
        }
        return EMPTY;
      }),
    ))).subscribe(snapshot => {
      if (!this.isCurrent(owner) || this.paused()) return;
      this.vitalsSignal.set(snapshot.animals);
      this.summarySignal.set(snapshot.summary);
      this.clockSignal.set(Date.parse(snapshot.generatedAt));
      this.error.set(null);
      if (this.detailId) this.refreshDetail();
    });
  }
  private refreshDetail(): void {
    if (!this.detailId || !this.owner || this.paused() || this.detailSubscription && !this.detailSubscription.closed) return;
    const id = this.detailId;
    const owner = this.owner;
    this.detailSubscription = this.api.detail(id).subscribe({
      next: detail => {
        if (!this.isCurrent(owner) || this.paused() || this.detailId !== id) return;
        this.detailVitalSignal.set(detail.vital);
        this.readingsSignal.set(detail.readings);
        this.anomaliesSignal.set(detail.recentAnomalies);
        this.detailError.set(null);
        this.detailLoading.set(false);
      },
      error: () => {
        if (!this.isCurrent(owner) || this.paused() || this.detailId !== id) return;
        this.clearDetail();
        this.detailError.set('No se pudo cargar el detalle y el historial del animal. Revisa tu conexión o sesión.');
      },
    });
  }
  private clearDetail(): void {
    this.detailVitalSignal.set(null);
    this.readingsSignal.set([]);
    this.anomaliesSignal.set([]);
    this.detailError.set(null);
    this.detailLoading.set(false);
  }
  private cancelRequests(cancelSimulation = true): void {
    this.polling?.unsubscribe();
    this.polling = null;
    this.detailSubscription?.unsubscribe();
    this.detailSubscription = null;
    if (cancelSimulation) {
      this.simulationSubscription?.unsubscribe();
      this.simulationSubscription = null;
    }
  }
  private isCurrent(owner: typeof this.owner): boolean {
    return !!owner && this.owner === owner && this.iam.currentAccount() === owner;
  }
  private syncSession(): void {
    const account = this.iam.currentAccount();
    if (account !== this.owner) this.changeSession(account);
  }
  private changeSession(account: typeof this.owner): void {
    this.cancelRequests();
    this.owner = account;
    this.ownerSignal.set(account);
    this.vitalsSignal.set([]);
    this.summarySignal.set(emptySummary());
    this.clearDetail();
    this.clockSignal.set(null);
    this.lastSimulatedSignal.set(null);
    this.selectedSimulationId.set('');
    this.simulationError.set(null);
    this.error.set(null);
    this.pausedSignal.set(false);
    this.searchQuery.set('');
    this.lotFilter.set('ALL');
    this.statusFilter.set('ALL');
    if (account && this.users) {
      this.startPolling();
      if (this.detailId) { this.detailLoading.set(true); this.refreshDetail(); }
    }
  }
}