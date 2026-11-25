import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IotSummary } from '../../../application/iot-summary';

/** The five summary cards on top of the IoT dashboard. */
@Component({
  selector: 'app-iot-summary-bar',
  templateUrl: './iot-summary-bar.html',
  styleUrl: './iot-summary-bar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IotSummaryBar {
  readonly summary = input.required<IotSummary>();
}
