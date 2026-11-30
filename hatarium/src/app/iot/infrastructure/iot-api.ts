import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AnimalVital } from '../application/iot.store';
import { IotSummary } from '../application/iot-summary';
import { IotReportRow, ReportPeriod } from '../application/iot-report';
import { IotAnomaly } from '../domain/model/iot-anomaly.entity';
import { TelemetryReading } from '../domain/model/telemetry-reading.entity';

export interface VitalsResponse {
  summary: IotSummary;
  animals: AnimalVital[];
  generatedAt: string;
}
export interface DetailResponse extends Omit<AnimalVital, 'heartRateSeries' | 'temperatureSeries'> {
  readings: TelemetryReading[];
  recentAnomalies: IotAnomaly[];
}
export interface ReportResponse {
  period: ReportPeriod;
  from: string;
  to: string;
  rows: IotReportRow[];
}

@Service()
export class IotApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.vantaraBackendBaseUrl + '/iot';

  activateDevice(animalId: string): Observable<unknown> {
    return this.http.put(this.base + '/devices/' + encodeURIComponent(animalId), {});
  }
  vitals(): Observable<VitalsResponse> {
    return this.http.get<VitalsResponse>(this.base + '/vitals');
  }
  detail(animalId: string): Observable<DetailResponse> {
    return this.http.get<DetailResponse>(this.base + '/animals/' + encodeURIComponent(animalId) + '/vitals');
  }
  report(period: ReportPeriod): Observable<ReportResponse> {
    return this.http.get<ReportResponse>(this.base + '/reports', { params: { period } });
  }
  simulate(animalId: string): Observable<unknown> {
    return this.http.post(this.base + '/animals/' + encodeURIComponent(animalId) + '/simulations', { scenario: 'FEVER' });
  }
}