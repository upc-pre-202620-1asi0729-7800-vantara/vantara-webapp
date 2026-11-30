import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { TranslatePipe } from '@ngx-translate/core';

/** Plan selection for authenticated users changing their subscription. */
@Component({
  selector: 'app-plans-view',
  imports: [MatButtonModule, MatCardModule, TranslatePipe],
  templateUrl: './plans-view.html',
  styleUrl: './plans-view.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class PlansView {
  private readonly router = inject(Router);

  readonly plans = [
    { id: 'basic', name: 'Básico', price: 'S/ 29.90', animals: 'Hasta 50 animales' },
    { id: 'professional', name: 'Profesional', price: 'S/ 49.90', animals: 'Hasta 200 animales' },
    { id: 'premium', name: 'Premium', price: 'S/ 89.90', animals: 'Animales ilimitados' }
  ];

  selectPlan(): void {
    void this.router.navigate(['/config/payments/method']);
  }
}
