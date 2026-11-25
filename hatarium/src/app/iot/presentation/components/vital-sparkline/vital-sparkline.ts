import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type SparklineTone = 'green' | 'critical' | 'muted';

const WIDTH = 300;
const HEIGHT = 46;
const PADDING = 6;

/**
 * Sparkline of the latest readings. A highlight travels along the line at the
 * pace of the heartbeat so the trace feels alive.
 */
@Component({
  selector: 'app-vital-sparkline',
  templateUrl: './vital-sparkline.html',
  styleUrl: './vital-sparkline.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VitalSparkline {
  readonly values = input<number[]>([]);
  readonly tone = input<SparklineTone>('green');
  /** Beats per minute, used to pace the flowing highlight. */
  readonly bpm = input(60);
  readonly paused = input(false);
  /** Unique suffix so several gradients can live in one page. */
  readonly uid = input('0');

  readonly width = WIDTH;
  readonly height = HEIGHT;

  /** Seconds the highlight needs to cross the line: faster pulse, faster flow. */
  readonly flowSeconds = computed(() => {
    const bpm = Math.max(30, this.bpm());
    return Math.max(0.9, Math.min(4, 240 / bpm));
  });

  private readonly points = computed(() => {
    const values = this.values();
    if (values.length < 2) return [] as [number, number][];
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = Math.max(max - min, 4);
    const mid = (max + min) / 2;
    return values.map((value, index): [number, number] => [
      (index / (values.length - 1)) * WIDTH,
      HEIGHT / 2 - ((value - mid) / span) * (HEIGHT - PADDING * 2),
    ]);
  });

  readonly line = computed(() => {
    const points = this.points();
    return points.length ? 'M' + points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L') : '';
  });

  readonly area = computed(() => {
    const line = this.line();
    return line ? `${line} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z` : '';
  });
}
