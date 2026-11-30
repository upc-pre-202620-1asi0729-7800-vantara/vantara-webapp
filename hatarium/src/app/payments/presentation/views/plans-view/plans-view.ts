import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { TranslatePipe } from '@ngx-translate/core';

/** Public plan selection for new accounts; existing users continue to payment setup. */
@Component({
  selector: 'app-plans-view',
  imports: [MatButtonModule, MatCardModule, TranslatePipe],
  templateUrl: './plans-view.html',
  styleUrl: './plans-view.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class PlansView {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly plans = [
    { id: 'basic', name: 'Básico', price: 'S/ 29.90', animals: 'Hasta 50 animales' },
    { id: 'professional', name: 'Profesional', price: 'S/ 49.90', animals: 'Hasta 200 animales' },
    { id: 'premium', name: 'Premium', price: 'S/ 89.90', animals: 'Animales ilimitados' }
  ];

  selectPlan(planId: string): void {
    if (this.router.url.startsWith('/suscripcion/planes')) {
      const email = this.route.snapshot.queryParamMap.get('email');
      if (!email) {
        void this.router.navigate(['/iam/sign-up']);
        return;
      }
      void this.router.navigate(['/iam/verify-email'], {queryParams: {email, plan: planId}});
      return;
    }

    void this.router.navigate(['/config/payments/method']);
  }
}