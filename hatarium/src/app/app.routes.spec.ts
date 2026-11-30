import {routes} from './app.routes';

/** Verifies the application boots into the IAM flow. */
describe('app routes', () => {
  it('redirects the empty path to the IAM sign-in page', () => {
    const rootRedirect = routes.find(route => route.path === '' && route.pathMatch === 'full');

    expect(rootRedirect).toBeDefined();
    expect(rootRedirect?.redirectTo).toBe('iam/sign-in');
  });

  it('keeps the wildcard redirect inside IAM', () => {
    const wildcard = routes.find(route => route.path === '**');

    expect(wildcard?.redirectTo).toBe('iam/sign-in');
  });

  it('protects every veterinary route with the veterinarian guard', () => {
    const layoutRoute = routes.find(route => route.component && route.children?.length);
    const veterinaryRoutes = layoutRoute?.children?.filter(route => route.path?.startsWith('veterinary/')) ?? [];

    expect(veterinaryRoutes.length).toBe(10);
    for (const route of veterinaryRoutes) {
      expect(route.canActivate?.length).toBeGreaterThan(0);
    }
  });
});


describe('IoT appointment and notification integration', () => {
  it('preserves each appointment origin and converts only a UTC IoT detection time', async () => {
    const {VeterinaryApiMapper} = await import('./veterinary-and-health/infrastructure/veterinary-api-mapper');
    const base = {id: 'appointment', rancherId: 1, veterinarianId: 2, requestedBy: 1,
      scheduledAt: '2026-11-30T09:37:51', reason: 'Check', status: 'scheduled'};
    for (const origin of ['RANCHER_REQUEST', 'TECHNICAL_VISIT', 'IOT'] as const) {
      const appointment = VeterinaryApiMapper.toAppointmentEntity({...base, origin});
      expect(appointment.origin).toBe(origin);
      expect(appointment.status).toBe('scheduled');
      expect(appointment.veterinarianId).toBe('2');
      expect(appointment.scheduledAt).toBe(origin === 'IOT' ? base.scheduledAt + 'Z' : base.scheduledAt);
    }
    expect(VeterinaryApiMapper.toAppointmentEntity({...base, origin: 'IOT', scheduledAt: '2026-11-30T09:37:51Z'}).scheduledAt)
      .toBe('2026-11-30T09:37:51Z');
  });

  it('keeps health alert content and links to the related appointment or animal', async () => {
    const {NotificationApiMapper} = await import('./notifications/infrastructure/notificationApiMapper');
    const {NotificationItem} = await import('./notifications/presentation/notification-item/notification-item');
    const item = new NotificationItem();
    const mapper = new NotificationApiMapper();
    item.notification = mapper.toNotification({id: 'notice', type: 'HEALTH_ALERT', title: 'Critical',
      description: 'Fever', relatedEntityType: 'Appointment', relatedEntityId: 'appointment'});
    expect(item.notification.title).toBe('Critical');
    expect(item.notification.description).toBe('Fever');
    expect(item.categoryKey).toBe('health');
    expect(item.relatedLink).toEqual(['/veterinary/appointments', 'appointment']);
    item.notification = mapper.toNotification({type: 'HEALTH_ALERT', relatedEntityType: 'Animal', relatedEntityId: 'animal'});
    expect(item.relatedLink).toEqual(['/livestock/animals', 'animal']);
  });
});


describe('appointment calendar classification', () => {
  it('excludes invalid non-IoT dates and keeps scheduled IoT care visible', async () => {
    const { TestBed } = await import('@angular/core/testing');
    const { signal } = await import('@angular/core');
    const { Router } = await import('@angular/router');
    const { Appointment } = await import('./veterinary-and-health/domain/model/appointment.entity');
    const { VeterinaryStore } = await import('./veterinary-and-health/application/veterinary.store');
    const { ExternalDataService } = await import('./veterinary-and-health/infrastructure/services/external-data');
    const { AppointmentCalendarComponent } = await import('./veterinary-and-health/presentation/components/appointment-calendar/appointment-calendar');
    const create = (id: string, origin: 'RANCHER_REQUEST' | 'TECHNICAL_VISIT' | 'IOT', status: string, scheduledAt: string) =>
      Object.assign(new Appointment(), { id, origin, status, scheduledAt, reason: 'Check' });
    const appointments = signal([
      create('invalid-scheduled', 'RANCHER_REQUEST', 'scheduled', 'invalid'),
      create('invalid-completed', 'TECHNICAL_VISIT', 'completed', 'invalid'),
      create('past', 'RANCHER_REQUEST', 'scheduled', '2000-01-01T12:00:00'),
      create('future', 'TECHNICAL_VISIT', 'scheduled', '2999-01-01T12:00:00'),
      create('completed', 'RANCHER_REQUEST', 'completed', '2999-01-01T12:00:00'),
      create('iot-past', 'IOT', 'scheduled', '2000-01-01T12:00:00Z'),
      create('iot-invalid', 'IOT', 'scheduled', 'invalid'),
    ]);
    TestBed.configureTestingModule({ providers: [
      { provide: VeterinaryStore, useValue: { appointments } },
      { provide: ExternalDataService, useValue: {} },
      { provide: Router, useValue: {} },
    ] });
    const component = TestBed.runInInjectionContext(() => new AppointmentCalendarComponent());
    expect(component.filteredAppointments().map(appointment => appointment.id).sort())
      .toEqual(['future', 'iot-invalid', 'iot-past']);
    component.setTab('historial');
    expect(component.filteredAppointments().map(appointment => appointment.id).sort())
      .toEqual(['completed', 'past']);
  });
});
