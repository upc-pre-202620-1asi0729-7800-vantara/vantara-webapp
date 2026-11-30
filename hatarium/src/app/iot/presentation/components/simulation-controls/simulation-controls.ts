import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-simulation-controls',
  imports: [MatIconModule],
  templateUrl: './simulation-controls.html',
  styleUrl: './simulation-controls.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SimulationControls {
  readonly paused = input(false);

  readonly pauseToggle = output<void>();
  readonly simulateAnomaly = output<void>();
  readonly reportMode = output<void>();

}
