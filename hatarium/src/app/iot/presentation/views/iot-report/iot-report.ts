import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of, switchMap, tap } from 'rxjs';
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
  protected readonly periods = (Object.keys(REPORT_PERIOD_LABEL) as ReportPeriod[])
    .map(value => ({ value, label: REPORT_PERIOD_LABEL[value] }));
  protected readonly period = signal<ReportPeriod>('24h');
  protected readonly rows = signal<IotReportRow[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly generatedAt = signal('');
  protected readonly totalAnomalies = computed(() => this.rows().reduce((sum, row) => sum + row.anomalies, 0));
  protected readonly periodLabel = computed(() => REPORT_PERIOD_LABEL[this.period()].toLowerCase());

  constructor() {
    toObservable(this.period).pipe(
      tap(() => { this.loading.set(true); this.error.set(null); this.rows.set([]); }),
      switchMap(period => this.api.report(period).pipe(
        catchError(() => {
          this.error.set('No se pudo cargar el reporte IoT. Revisa tu conexión o sesión.');
          return of(null);
        }),
      )),
      takeUntilDestroyed(),
    ).subscribe(report => {
      this.loading.set(false);
      if (report) { this.rows.set(report.rows); this.generatedAt.set(report.to); }
    });
  }

  protected print(): void { window.print(); }
  protected exportCsv(): void {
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