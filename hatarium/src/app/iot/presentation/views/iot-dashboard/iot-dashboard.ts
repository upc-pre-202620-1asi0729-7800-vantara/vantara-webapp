import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { IotStore } from '../../../application/iot.store';
import { IotFilters } from '../../components/iot-filters/iot-filters';
import { IotSummaryBar } from '../../components/iot-summary-bar/iot-summary-bar';
import { SimulationControls } from '../../components/simulation-controls/simulation-controls';
import { VitalCard } from '../../components/vital-card/vital-card';

/** Pantalla 1: signos vitales en vivo del ganado. */
@Component({
  selector: 'app-iot-dashboard',
  imports: [MatIconModule, IotFilters, IotSummaryBar, SimulationControls, VitalCard],
  templateUrl: './iot-dashboard.html',
  styleUrl: './iot-dashboard.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IotDashboard {
  protected readonly store = inject(IotStore);
  private readonly router = inject(Router);

  /** Simulated clock as hh:mm:ss a. m. */
  protected readonly clock = computed(() =>
    new Date(this.store.clockMs()).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));

  constructor() {
    this.store.start();
  }

  protected openReport(): void {
    void this.router.navigateByUrl('/iot/report');
  }
}
