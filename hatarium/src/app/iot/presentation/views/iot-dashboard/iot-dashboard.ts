import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { IotStore } from '../../../application/iot.store';
import { IotFilters } from '../../components/iot-filters/iot-filters';
import { IotSummaryBar } from '../../components/iot-summary-bar/iot-summary-bar';
import { SimulationControls } from '../../components/simulation-controls/simulation-controls';
import { VitalCard } from '../../components/vital-card/vital-card';

@Component({
  selector: 'app-iot-dashboard',
  imports: [MatIconModule, IotFilters, IotSummaryBar, SimulationControls, VitalCard],
  templateUrl: './iot-dashboard.html',
  styleUrl: './iot-dashboard.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IotDashboard implements OnDestroy {
  protected readonly store = inject(IotStore);
  private readonly router = inject(Router);
  protected readonly clock = computed(() => this.store.clockMs() === null ? '—' : new Date(this.store.clockMs()!).toLocaleTimeString('es-PE'));
  constructor() { this.store.start(); }
  ngOnDestroy(): void { this.store.stop(); }
  protected openReport(): void { void this.router.navigateByUrl('/iot/report'); }
}