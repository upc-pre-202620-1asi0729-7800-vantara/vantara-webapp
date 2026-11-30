import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { IotStore } from '../../../application/iot.store';
import { ANOMALY_LABEL } from '../../../domain/model/iot-anomaly.entity';
import { VitalRange } from '../../../domain/model/vital-thresholds';
import { VITAL_STATUS_ICON, VITAL_STATUS_LABEL } from '../../../domain/model/vital-status';
import { DeviceStatusBadge } from '../../components/device-status-badge/device-status-badge';

const WIDTH = 600;
const HEIGHT = 140;
const POINTS = 120;

interface Chart {
  line: string;
  bandTop: number;
  bandHeight: number;
  min: number;
  max: number;
}

/** Detalle de un animal: pulso y temperatura con sus umbrales, eventos y dispositivo. */
@Component({
  selector: 'app-iot-animal-detail',
  imports: [RouterLink, DatePipe, MatIconModule, DeviceStatusBadge],
  templateUrl: './iot-animal-detail.html',
  styleUrl: './iot-animal-detail.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IotAnimalDetail implements OnDestroy {
  protected readonly store = inject(IotStore);
  private readonly animalId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly width = WIDTH;
  protected readonly height = HEIGHT;
  protected readonly labels = ANOMALY_LABEL;
  protected readonly vital = computed(() => this.store.vitalOf(this.animalId));
  protected readonly statusLabel = computed(() => VITAL_STATUS_LABEL[this.vital()?.status ?? 'NO_DEVICE']);
  protected readonly statusIcon = computed(() => VITAL_STATUS_ICON[this.vital()?.status ?? 'NO_DEVICE']);
  protected readonly events = computed(() => this.store.anomaliesOf(this.animalId).slice(0, 12));

  protected readonly heartChart = computed(() => this.chart('heartRate'));
  protected readonly temperatureChart = computed(() => this.chart('temperature'));

  constructor() {
    this.store.start();
    this.store.openDetail(this.animalId);
  }

  ngOnDestroy(): void { this.store.closeDetail(); this.store.stop(); }

  private chart(metric: 'heartRate' | 'temperature'): Chart | null {
    const vital = this.vital();
    const readings = this.store.readingsOf(this.animalId).slice(-POINTS);
    if (!vital || readings.length < 2) return null;

    const range: VitalRange = vital.thresholds[metric];
    const values = readings.map(reading => reading[metric]);
    const min = Math.min(range.min, ...values) - (metric === 'heartRate' ? 6 : 0.3);
    const max = Math.max(range.max, ...values) + (metric === 'heartRate' ? 6 : 0.3);
    const y = (value: number) => HEIGHT - ((value - min) / (max - min)) * HEIGHT;
    const line = 'M' + values.map((value, index) =>
      `${((index / (values.length - 1)) * WIDTH).toFixed(1)},${y(value).toFixed(1)}`).join(' L');
    return { line, bandTop: y(range.max), bandHeight: y(range.min) - y(range.max), min, max };
  }
}
