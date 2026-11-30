import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { AnimalVital } from '../../../domain/model/iot-live.models';
import { VITAL_STATUS_LABEL } from '../../../domain/model/vital-status';

@Component({
  selector: 'app-simulation-controls',
  imports: [MatIconModule],
  templateUrl: './simulation-controls.html',
  styleUrl: './simulation-controls.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SimulationControls {
  readonly paused = input(false);
  readonly animals = input<AnimalVital[]>([]);
  readonly selectedId = input('');
  readonly loading = input(false);
  readonly statusLabels = VITAL_STATUS_LABEL;
  readonly pauseToggle = output<void>();
  readonly selectedIdChange = output<string>();
  readonly simulateAnomaly = output<void>();
  readonly reportMode = output<void>();

  protected selectAnimal(event: Event): void {
    this.selectedIdChange.emit((event.target as HTMLSelectElement).value);
  }
}