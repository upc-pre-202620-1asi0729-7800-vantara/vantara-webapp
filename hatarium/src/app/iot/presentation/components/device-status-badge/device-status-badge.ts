import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { LiveDevice } from '../../../domain/model/iot-live.models';

/** Collar state: connection, battery and signal, always with icon and text. */
@Component({
  selector: 'app-device-status-badge',
  imports: [MatIconModule],
  template: `
    @if (device(); as d) {
      <span class="badge" [class.offline]="d.status === 'OFFLINE'">
        <mat-icon>{{ d.status === 'ONLINE' ? 'sensors' : 'sensors_off' }}</mat-icon>
        {{ d.status === 'ONLINE' ? 'Conectado' : 'Desconectado' }}
      </span>
      <span class="meta"><mat-icon>{{ batteryIcon() }}</mat-icon>{{ d.battery }}%</span>
      <span class="meta"><mat-icon>network_cell</mat-icon>{{ d.signal }}%</span>
    } @else {
      <span class="badge offline"><mat-icon>sensors_off</mat-icon>Sin dispositivo</span>
    }
  `,
  styles: `
    :host { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 14px; }
    .badge, .meta { display: inline-flex; align-items: center; gap: 4px; font-weight: 700; color: #16a34a; }
    .meta { color: #29493a; font-weight: 600; }
    .badge.offline { color: #7b2d2d; }
    mat-icon { width: 18px; height: 18px; font-size: 18px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeviceStatusBadge {
  readonly device = input<LiveDevice | null>(null);
  protected readonly batteryIcon = computed(() => {
    const battery = this.device()?.battery ?? 0;
    return battery < 15 ? 'battery_alert' : battery < 50 ? 'battery_3_bar' : 'battery_full';
  });
}
