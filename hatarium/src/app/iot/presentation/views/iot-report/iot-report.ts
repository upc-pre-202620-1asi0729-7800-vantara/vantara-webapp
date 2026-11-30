import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { combineLatest, catchError, of, switchMap, tap } from 'rxjs';
import { IamStore } from '../../../../iam/application/iam.store';
import { downloadCsv } from '../../../../shared/infrastructure/csv-export';
import { IotApi } from '../../../infrastructure/iot-api';
import { IotReportRow, REPORT_PERIOD_LABEL, ReportPeriod } from '../../../application/iot-report';

@Component({
  selector: 'app-iot-report',
  imports: [RouterLink],
  templateUrl: './iot-report.html',
  styleUrl: './iot-report.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IotReport {
  private readonly api = inject(IotApi);
  private readonly iam = inject(IamStore);
  private readonly reportRows = signal<IotReportRow[]>([]);
  private readonly reportDate = signal('');
  private readonly loadedPeriod = signal<ReportPeriod | null>(null);
  private readonly reportOwner = signal<ReturnType<IamStore['currentAccount']>>(null);
  protected readonly periods = (Object.keys(REPORT_PERIOD_LABEL) as ReportPeriod[])
    .map(value => ({ value, label: REPORT_PERIOD_LABEL[value] }));
  protected readonly period = signal<ReportPeriod>('24h');
  protected readonly error = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly ready = computed(() => !!this.iam.currentAccount()
    && this.iam.currentAccount() === this.reportOwner() && this.loadedPeriod() === this.period()
    && !this.loading() && !this.error());
  protected readonly rows = computed(() => this.ready() ? this.reportRows() : []);
  protected readonly generatedAt = computed(() => this.ready() ? this.reportDate() : '');
  protected readonly totalAnomalies = computed(() => this.rows().reduce((sum, row) => sum + row.anomalies, 0));
  protected readonly periodLabel = computed(() => REPORT_PERIOD_LABEL[this.period()].toLowerCase());

  constructor() {
    combineLatest([toObservable(this.iam.currentAccount), toObservable(this.period)]).pipe(
      tap(() => this.clearReport()),
      switchMap(([account, period]) => {
        if (!account) {
          this.loading.set(false);
          return of(null);
        }
        return this.api.report(period).pipe(
          catchError(() => {
            if (this.iam.currentAccount() === account && this.period() === period) {
              this.error.set('No se pudo cargar el reporte IoT. Revisa tu conexión o sesión.');
              this.loading.set(false);
            }
            return of(null);
          }),
          switchMap(report => of(report ? { report, account, period } : null)),
        );
      }),
      takeUntilDestroyed(),
    ).subscribe(result => {
      if (!result || this.iam.currentAccount() !== result.account || this.period() !== result.period) return;
      if (result.report.period !== result.period) {
        this.error.set('El período recibido no coincide con el solicitado.');
        this.loading.set(false);
        return;
      }
      this.reportRows.set(result.report.rows);
      this.reportDate.set(result.report.to);
      this.reportOwner.set(result.account);
      this.loadedPeriod.set(result.period);
      this.loading.set(false);
    });
  }

  protected selectPeriod(period: ReportPeriod): void {
    if (period === this.period()) return;
    this.clearReport();
    this.period.set(period);
  }
  private clearReport(): void {
    this.loading.set(true);
    this.error.set(null);
    this.reportRows.set([]);
    this.reportDate.set('');
    this.loadedPeriod.set(null);
    this.reportOwner.set(null);
  }
  protected print(): void { if (this.ready()) window.print(); }
  protected exportCsv(): void {
    if (!this.ready()) return;
    const fmt = (value: number | undefined, digits: number) => value === undefined ? '' : value.toFixed(digits);
    try {
      downloadCsv('reporte-iot-' + this.period() + '.csv', [
        ['Arete', 'Animal', 'Lote', 'Pulso prom (lpm)', 'Pulso máx', 'Pulso mín', 'Temp prom (°C)', 'Temp máx', 'Temp mín', 'Anomalías'],
        ...this.rows().map(row => [
          row.earTag, row.name, row.lotName,
          fmt(row.heartRate?.avg, 0), fmt(row.heartRate?.max, 0), fmt(row.heartRate?.min, 0),
          fmt(row.temperature?.avg, 1), fmt(row.temperature?.max, 1), fmt(row.temperature?.min, 1),
          row.anomalies,
        ]),
      ]);
    } catch { this.error.set('No se pudo exportar el reporte CSV.'); }
  }
}