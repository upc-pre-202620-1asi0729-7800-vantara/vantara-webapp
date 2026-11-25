import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { downloadCsv } from '../../../../shared/infrastructure/csv-export';
import { IotStore } from '../../../application/iot.store';
import { REPORT_PERIOD_LABEL, ReportPeriod } from '../../../application/iot-report';

/** Pantalla 2: resumen por animal (promedio, máximo, mínimo y anomalías). */
@Component({
  selector: 'app-iot-report',
  imports: [RouterLink],
  templateUrl: './iot-report.html',
  styleUrl: './iot-report.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IotReport {
  private readonly store = inject(IotStore);

  protected readonly periods = (Object.keys(REPORT_PERIOD_LABEL) as ReportPeriod[])
    .map(value => ({ value, label: REPORT_PERIOD_LABEL[value] }));
  protected readonly period = signal<ReportPeriod>('24h');
  protected readonly rows = computed(() => this.store.report(this.period()));
  protected readonly totalAnomalies = computed(() => this.rows().reduce((sum, row) => sum + row.anomalies, 0));
  protected readonly periodLabel = computed(() => REPORT_PERIOD_LABEL[this.period()].toLowerCase());

  constructor() {
    this.store.start();
  }

  protected print(): void {
    window.print();
  }

  protected exportCsv(): void {
    const fmt = (value: number | undefined, digits: number) => (value === undefined ? '' : value.toFixed(digits));
    downloadCsv(`reporte-iot-${this.period()}.csv`, [
      ['Arete', 'Animal', 'Lote', 'Pulso prom (lpm)', 'Pulso máx', 'Pulso mín', 'Temp prom (°C)', 'Temp máx', 'Temp mín', 'Anomalías'],
      ...this.rows().map(row => [
        row.earTag, row.name, row.lotName,
        fmt(row.heartRate?.avg, 0), fmt(row.heartRate?.max, 0), fmt(row.heartRate?.min, 0),
        fmt(row.temperature?.avg, 1), fmt(row.temperature?.max, 1), fmt(row.temperature?.min, 1),
        row.anomalies,
      ]),
    ]);
  }
}
