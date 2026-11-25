import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { SimSpeed } from '../../../infrastructure/telemetry-simulator';

/**
 * Speed selector, pause/resume, "simular anomalía" and report mode.
 * Only 1x and 2x are offered for now; the simulator already supports 4x and 8x.
 */
@Component({
  selector: 'app-simulation-controls',
  imports: [MatIconModule],
  templateUrl: './simulation-controls.html',
  styleUrl: './simulation-controls.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SimulationControls {
  readonly speed = input<SimSpeed>(1);
  readonly paused = input(false);

  readonly speedChange = output<SimSpeed>();
  readonly pauseToggle = output<void>();
  readonly simulateAnomaly = output<void>();
  readonly reportMode = output<void>();

  protected readonly speeds: SimSpeed[] = [1, 2];
}
