import { Routes } from '@angular/router';
import { IotDashboard } from './views/iot-dashboard/iot-dashboard';
import { IotReport } from './views/iot-report/iot-report';
import { IotAnimalDetail } from './views/iot-animal-detail/iot-animal-detail';

/** Routes for the IoT bounded context. `report` goes before `:id` so it is not read as an animal id. */
export const iotRoutes: Routes = [
  { path: '', component: IotDashboard },
  { path: 'report', component: IotReport },
  { path: ':id', component: IotAnimalDetail }
];
