import { VitalStatus } from '../domain/model/vital-status';

/** Counters shown in the five summary cards. */
export interface IotSummary {
  monitored: number;
  normal: number;
  warning: number;
  critical: number;
  noSignal: number;
}

/** Counts animals per status; animals without device are not "monitored". */
export function summarizeStatuses(statuses: VitalStatus[]): IotSummary {
  const monitored = statuses.filter(status => status !== 'NO_DEVICE');
  const count = (wanted: VitalStatus) => monitored.filter(status => status === wanted).length;
  return {
    monitored: monitored.length,
    normal: count('NORMAL'),
    warning: count('WARNING'),
    critical: count('CRITICAL'),
    noSignal: count('NO_SIGNAL'),
  };
}
