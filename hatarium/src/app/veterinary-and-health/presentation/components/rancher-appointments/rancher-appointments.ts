import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTabsModule } from '@angular/material/tabs';
import { VeterinaryStore } from '../../../application/veterinary.store';
import {
  AnimalDTO,
  ExternalDataService
} from '../../../infrastructure/services/external-data';
import { SessionProfile } from '../../../../shared/application/session-profile';
import { AppointmentAnimal } from '../../../domain/model/appointment-animal.entity';

@Component({
  selector: 'app-rancher-appointments',
  standalone: true,
  imports: [CommonModule, RouterLink, MatCardModule, MatIconModule, MatButtonModule, MatTabsModule, TranslatePipe],
  templateUrl: './rancher-appointments.html',
  styleUrl: './rancher-appointments.css'
})
export class RancherAppointmentsComponent implements OnInit {
  public store = inject(VeterinaryStore);
  private externalData = inject(ExternalDataService);
  private session = inject(SessionProfile);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private translate = inject(TranslateService);

  /** Shows a confirmation banner after the rancher creates an appointment. */
  public readonly created = signal(this.route.snapshot.queryParamMap.get('created') === '1');
  public readonly cancellingId = signal<string | null>(null);
  public readonly selectedVeterinarians = signal<Record<number, number>>({});
  public readonly assigningAnomalyId = signal<number | null>(null);
  public animals = signal<AnimalDTO[]>([]);
  public appointmentAnimalMap = signal<Record<string, string>>({});
  public veterinarianMap = signal<Record<string, string>>({});

  public readonly rancherAppointments = computed(() => {
    const userId = this.session.user()?.id;
    if (!userId) return [];
    return this.store.appointments()
      .filter(appointment => appointment.rancherId === userId)
      .sort((first, second) =>
        new Date(second.scheduledAt).getTime() - new Date(first.scheduledAt).getTime()
      );
  });

  public readonly upcomingAppointments = computed(() => {
    const now = Date.now();
    return this.rancherAppointments().filter(
      appointment =>
        appointment.status === 'scheduled' &&
        (appointment.origin === 'IOT' || new Date(appointment.scheduledAt).getTime() >= now),
    );
  });

  public readonly completedAppointments = computed(() =>
    this.rancherAppointments().filter(appointment => appointment.status === 'completed')
  );

  public readonly animalHealth = computed(() => {
    const records = this.store.records();
    return this.animals().map(animal => {
      const animalRecords = records.filter(record => record.animalId === animal.id);
      const latest = [...animalRecords].sort((first, second) =>
        new Date(second.recordedAt).getTime() - new Date(first.recordedAt).getTime()
      )[0];
      return {
        animal,
        latestRecord: latest ?? null,
        recordCount: animalRecords.length
      };
    }).filter(item => item.recordCount > 0);
  });

  ngOnInit(): void {
    this.store.loadAppointments();
    this.store.loadMedicalRecords();

    this.store.loadPendingIotCares();
    this.store.loadVeterinarians();

    this.externalData.getAnimals().subscribe(list => this.animals.set(list));

    this.externalData.getVeterinarians().subscribe(vets => {
      const map: Record<string, string> = {};
      vets.forEach(vet => { map[vet.id] = vet.fullName; });
      this.veterinarianMap.set(map);
    });

    this.externalData.getAppointmentAnimals().subscribe(relations => {
      const map: Record<string, string> = {};
      relations.forEach(relation => {
        map[relation.appointmentId] = relation.animalId;
      });
      this.appointmentAnimalMap.set(map);
    });
  }

  public animalLabel(animalId: string): string {
    const animal = this.animals().find(item => item.id === animalId);
    return animal ? `#${animal.earTag} · ${animal.name}` : animalId;
  }

  public veterinarianName(vetId: string): string {
    return this.veterinarianMap()[vetId] || vetId;
  }

  public statusKey(status: string): string {
    if (status === 'completed') return 'DETAIL.STATUS_COMPLETED';
    if (status === 'cancelled') return 'DETAIL.STATUS_CANCELLED';
    return 'DETAIL.STATUS_SCHEDULED';
  }

  public goToAnimal(animalId: string): void {
    void this.router.navigate(['/livestock/animals', animalId]);
  }

  /** Lets the rancher cancel a scheduled appointment (backend status change). */
  public cancelAppointment(appointmentId: string): void {
    if (this.cancellingId()) return;

    const confirmed = window.confirm(
      this.translate.instant('RANCHER_APPOINTMENTS.CANCEL_CONFIRM'),
    );
    if (!confirmed) return;

    this.cancellingId.set(appointmentId);
    this.store
      .updateAppointment(appointmentId, {
        status: 'cancelled',
        cancellationReason: this.translate.instant('RANCHER_APPOINTMENTS.CANCEL_REASON'),
      })
      .subscribe({
        next: () => this.cancellingId.set(null),
        error: () => this.cancellingId.set(null),
      });
  }

  public selectVeterinarian(anomalyId: number, veterinarianId: number): void {
    this.selectedVeterinarians.update(current => ({
      ...current,
      [anomalyId]: veterinarianId
    }));
  }

  public assignVeterinarian(anomalyId: number): void {
    const veterinarianId = this.selectedVeterinarians()[anomalyId];

    if (!veterinarianId || this.assigningAnomalyId() !== null) {
      return;
    }

    this.assigningAnomalyId.set(anomalyId);

    this.store.assignIotCare(anomalyId, veterinarianId).subscribe({
      next: () => {
        this.assigningAnomalyId.set(null);
        this.selectedVeterinarians.update(current => {
          const updated = { ...current };
          delete updated[anomalyId];
          return updated;
        });

        // Recargar las citas para mostrar la nueva cita asignada.
        this.store.loadAppointments();
      },
      error: () => {
        this.assigningAnomalyId.set(null);
      }
    });
  }
}
