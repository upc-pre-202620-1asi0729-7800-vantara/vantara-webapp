import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AnimalVital } from '../../../application/iot.store';
import { VITAL_STATUS_ICON, VITAL_STATUS_LABEL } from '../../../domain/model/vital-status';
import { VitalSparkline } from '../vital-sparkline/vital-sparkline';

/** Card of one monitored animal: beating heart, pulse, temperature and trend. */
@Component({
  selector: 'app-vital-card',
  imports: [RouterLink, MatIconModule, VitalSparkline],
  templateUrl: './vital-card.html',
  styleUrl: './vital-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VitalCard {
  readonly vital = input.required<AnimalVital>();
  /** Freezes the heart and the trace while the simulation is paused. */
  readonly paused = input(false);

  readonly statusLabel = computed(() => VITAL_STATUS_LABEL[this.vital().status]);
  readonly statusIcon = computed(() => VITAL_STATUS_ICON[this.vital().status]);
  readonly hasSignal = computed(() => this.vital().status !== 'NO_SIGNAL' && !!this.vital().latest);
  readonly bpm = computed(() => this.vital().latest?.heartRate ?? 0);
  /** One heartbeat lasts 60 / bpm seconds. */
  readonly beatSeconds = computed(() => 60 / Math.max(30, this.bpm() || 60));
  readonly tone = computed(() => {
    const status = this.vital().status;
    return status === 'CRITICAL' ? 'critical' : status === 'NO_SIGNAL' ? 'muted' : 'green';
  });
}
