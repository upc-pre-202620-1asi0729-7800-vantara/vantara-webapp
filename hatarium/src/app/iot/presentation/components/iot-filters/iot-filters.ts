import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { IotStore, StatusFilter } from '../../../application/iot.store';

/** Search box, lot select and status chips; they write into the IoT store. */
@Component({
  selector: 'app-iot-filters',
  templateUrl: './iot-filters.html',
  styleUrl: './iot-filters.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IotFilters {
  protected readonly store = inject(IotStore);

  protected readonly chips: { value: StatusFilter; label: string }[] = [
    { value: 'ALL', label: 'Todos' },
    { value: 'NORMAL', label: 'Normal' },
    { value: 'WARNING', label: 'Advertencia' },
    { value: 'CRITICAL', label: 'Crítico' },
    { value: 'NO_SIGNAL', label: 'Sin señal' },
  ];

  protected onSearch(event: Event): void {
    this.store.searchQuery.set((event.target as HTMLInputElement).value);
  }

  protected onLot(event: Event): void {
    this.store.lotFilter.set((event.target as HTMLSelectElement).value);
  }
}
