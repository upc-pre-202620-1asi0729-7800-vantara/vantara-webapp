import { IotApi } from '../../../../iot/infrastructure/iot-api';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal
} from '@angular/core';

import { FormsModule } from '@angular/forms';

import { MatCard } from '@angular/material/card';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import {MatFormField, MatHint} from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelect, MatOption } from '@angular/material/select';
import {TranslatePipe} from '@ngx-translate/core';
import {LivestockStore} from '../../../application/livestock-store';
import {Router} from '@angular/router';
import {Animal} from '../../../domain/model/animal.entity';
import {isCalf} from '../../../../shared/domain/model/animal-age';
import {SessionProfile} from '../../../../shared/application/session-profile';

@Component({
  selector: 'app-animal-add',
  imports: [
    FormsModule,
    MatCard,
    MatButton,
    MatIcon,
    MatFormField,
    MatInput,
    MatSelect,
    MatOption,
    MatHint,
    TranslatePipe
  ],
  templateUrl: './animal-add.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './animal-add.css'
})
export class AnimalAdd {

  private livestockStore = inject(LivestockStore);
  private iotApi = inject(IotApi);
  private sessionProfile = inject(SessionProfile);
  private router = inject(Router);

  lots = this.livestockStore.lots;
  animals = this.livestockStore.animals;

  selectedLot = signal('');
  earTag = signal('');
  name = signal('');
  species = signal('');
  breed = signal('');
  sex = signal('');
  birthDate = signal('');
  readonly registeringCalf = computed(() => isCalf(this.birthDate()));
  readonly today = new Date().toLocaleDateString('sv-SE');
  weight = signal<number | null>(null);

  motherId = signal('');
  fatherId = signal('');

  photoUrl = signal('');
  readonly photoError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly activateCollar = signal(false);
  readonly registered = signal(false);
  readonly saveError = signal<string | null>(null);

  constructor() {
    this.livestockStore.loadLots();
    this.livestockStore.loadAnimals();
  }

  mothers = computed(() =>
    this.animals().filter(animal => animal.sex === 'Hembra' && !animal.isCalf())
  );

  fathers = computed(() =>
    this.animals().filter(animal => animal.sex === 'Macho' && !animal.isCalf())
  );

  setLot(value: string) {
    this.selectedLot.set(value);
  }

  setEarTag(value: string) {
    this.earTag.set(value);
  }

  setName(value: string) {
    this.name.set(value);
  }

  setSpecies(value: string) {
    this.species.set(value);
  }

  setBreed(value: string) {
    this.breed.set(value);
  }

  setSex(value: string) {
    this.sex.set(value);
  }

  setBirthDate(value: string) {
    this.birthDate.set(value);
  }

  setWeight(value: string) {
    this.weight.set(value ? Number(value) : null);
  }

  setMother(value: string) {
    this.motherId.set(value);
  }

  setFather(value: string) {
    this.fatherId.set(value);
  }

  get selectedMotherName(): string {
    const mother = this.animals().find(
      animal => animal.id === this.motherId()
    );

    return mother?.name || 'No especificada';
  }

  get selectedFatherName(): string {
    const father = this.animals().find(
      animal => animal.id === this.fatherId()
    );

    return father?.name || 'No especificado';
  }

  registerAnimal() {
    if (this.saving() || this.registered()) return;
    if (
      !this.selectedLot() ||
      !this.earTag() ||
      !this.name() ||
      !this.species() ||
      !this.breed() ||
      !this.sex() ||
      !this.birthDate() ||
      this.weight() === null
    ) {
      this.saveError.set('animalAdd.requiredFields');
      return;
    }

    const newAnimal = new Animal();

    if (this.birthDate() > this.today || this.weight()! <= 0) {
      this.saveError.set('animalAdd.invalidBirth');
      return;
    }
    if (this.animals().some(animal => animal.earTag === this.earTag().trim())) {
      this.saveError.set('animalAdd.duplicateEarTag');
      return;
    }

    newAnimal.id = '';
    newAnimal.rancherId = this.sessionProfile.userId();
    if (!newAnimal.rancherId || !/^\d+$/.test(newAnimal.rancherId)) {
      this.saveError.set('No se pudo identificar la cuenta ganadera. Inicia sesión nuevamente.');
      return;
    }
    newAnimal.lotId = this.selectedLot();
    newAnimal.earTag = this.earTag().trim();
    newAnimal.name = this.name().trim();
    newAnimal.species = this.species();
    newAnimal.breed = this.breed();
    newAnimal.sex = this.sex();
    newAnimal.birthDate = this.birthDate();
    newAnimal.motherId = this.motherId() || null;
    newAnimal.fatherId = this.fatherId() || null;
    newAnimal.weight = this.weight()!;
    newAnimal.status = 'active';
    newAnimal.registeredAt = new Date().toISOString().split('T')[0];
    newAnimal.photoUrl = this.photoUrl();
    this.saving.set(true);
    this.saveError.set(null);
    this.livestockStore.createAnimal(newAnimal).subscribe({
      next: animal => {
        if (!this.activateCollar()) {
          this.saving.set(false);
          this.router.navigate(['/livestock/animals']);
          return;
        }
        this.registered.set(true);
        if (!animal.id) {
          this.saving.set(false);
          this.saveError.set('El animal fue registrado, pero no se recibió su identificador para activar el collar.');
          return;
        }
        this.iotApi.activateDevice(animal.id).subscribe({
          next: () => {
            this.saving.set(false);
            this.router.navigate(['/livestock/animals']);
          },
          error: () => {
            this.saving.set(false);
            this.saveError.set('El animal fue registrado, pero no se pudo activar el collar. Puedes volver a la lista de animales.');
          },
        });
      },
      error: () => {
        this.saving.set(false);
        this.saveError.set('No se pudo registrar el animal. Comprueba el servidor y vuelve a intentar.');
      },
    });

  }
  cancel() {
    this.router.navigate(['/livestock/animals']);
  }

  volverGanado() {
    this.router.navigate(['/livestock/animals']);
  }

  onPhotoSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      this.photoError.set('animal.invalidImage');
      input.value = '';
      return;
    }

    this.photoError.set(null);

    const reader = new FileReader();

    reader.onload = () => {
      const image = new Image();

      image.onload = () => {
        const canvas = document.createElement('canvas');

        const maxWidth = 800;
        const maxHeight = 600;

        let width = image.width;
        let height = image.height;

        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }

        if (height > maxHeight) {
          width = (width * maxHeight) / height;
          height = maxHeight;
        }

        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext('2d');

        if (!context) {
          return;
        }

        context.drawImage(image, 0, 0, width, height);

        const compressedImage = canvas.toDataURL('image/jpeg', 0.7);

        this.photoUrl.set(compressedImage);
      };

      image.src = reader.result as string;
    };

    reader.readAsDataURL(file);
  }
}

