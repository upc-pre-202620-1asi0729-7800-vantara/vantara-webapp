import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AnimalVital, LiveAnomaly, LiveDevice, LiveReading } from '../domain/model/iot-live.models';
import { IotSummary } from '../application/iot-summary';
import { IotReportRow, ReportPeriod } from '../application/iot-report';
import { AnimalResource, DeviceResource, ReadingResource, AnomalyResource, VitalsResource, DetailResource, ReportResource } from './iot-resources';

export interface VitalsResponse { summary: IotSummary; animals: AnimalVital[]; generatedAt: string; }
export interface DetailResponse { vital: AnimalVital; readings: LiveReading[]; recentAnomalies: LiveAnomaly[]; }
export interface ReportResponse { period: ReportPeriod; from: string; to: string; rows: IotReportRow[]; }

function deviceOf(d: DeviceResource): LiveDevice {
  return { id: d.id, animalId: d.animalId, serial: d.serial, active: d.active, status: d.status,
    battery: d.battery, signal: d.signal, lastSeenAt: d.lastSeenAt, activatedAt: d.activatedAt };
}
function readingOf(r: ReadingResource): LiveReading {
  return { heartRate: r.heartRate, temperature: r.temperature, recordedAt: r.recordedAt };
}
function anomalyOf(a: AnomalyResource): LiveAnomaly {
  return { id: a.id, animalId: a.animalId, type: a.type, severity: a.severity,
    value: a.value, detectedAt: a.detectedAt, resolvedAt: a.resolvedAt };
}
function vitalOf(a: AnimalResource, heartRateSeries: number[], temperatureSeries: number[]): AnimalVital {
  return { animalId: a.animalId, earTag: a.earTag, name: a.name, lotId: a.lotId, lotName: a.lotName,
    breed: a.breed, device: a.device ? deviceOf(a.device) : null, latest: a.latest ? readingOf(a.latest) : null,
    status: a.status, thresholds: { heartRate: { ...a.thresholds.heartRate }, temperature: { ...a.thresholds.temperature } },
    heartRateSeries: [...heartRateSeries], temperatureSeries: [...temperatureSeries] };
}

@Service()
export class IotApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.vantaraBackendBaseUrl + '/iot';

  activateDevice(animalId: string): Observable<LiveDevice> {
    return this.http.put<DeviceResource>(this.base + '/devices/' + encodeURIComponent(animalId), {}).pipe(map(deviceOf));
  }
  vitals(): Observable<VitalsResponse> {
    return this.http.get<VitalsResource>(this.base + '/vitals').pipe(map(r => ({
      summary: { ...r.summary }, animals: r.animals.map(a => vitalOf(a, a.heartRateSeries, a.temperatureSeries)),
      generatedAt: r.generatedAt,
    })));
  }
  detail(animalId: string): Observable<DetailResponse> {
    return this.http.get<DetailResource>(this.base + '/animals/' + encodeURIComponent(animalId) + '/vitals').pipe(map(r => ({
      vital: vitalOf(r, r.readings.map(x => x.heartRate), r.readings.map(x => x.temperature)),
      readings: r.readings.map(readingOf), recentAnomalies: r.recentAnomalies.map(anomalyOf),
    })));
  }
  report(period: ReportPeriod): Observable<ReportResponse> {
    return this.http.get<ReportResource>(this.base + '/reports', { params: { period } }).pipe(map(r => ({
      period: r.period, from: r.from, to: r.to,
      rows: r.rows.map(row => ({ animalId: row.animalId, earTag: row.earTag, name: row.name, lotName: row.lotName,
        heartRate: row.heartRate ? { ...row.heartRate } : null, temperature: row.temperature ? { ...row.temperature } : null,
        sampleCount: row.sampleCount, anomalies: row.anomalies })),
    })));
  }
  simulate(animalId: string): Observable<{ animalId: string; scenario: 'FEVER' }> {
    return this.http.post<{ animalId: string; scenario: 'FEVER' }>(this.base + '/animals/' + encodeURIComponent(animalId) + '/simulations', { scenario: 'FEVER' });
  }
}