/** Health state of an animal derived from its latest telemetry reading. */
export type VitalStatus = 'NORMAL' | 'WARNING' | 'CRITICAL' | 'NO_SIGNAL' | 'NO_DEVICE';

/** Spanish label for each status (text is always shown next to the icon, never color alone). */
export const VITAL_STATUS_LABEL: Record<VitalStatus, string> = {
  NORMAL: 'Normal',
  WARNING: 'Advertencia',
  CRITICAL: 'Crítico',
  NO_SIGNAL: 'Sin señal',
  NO_DEVICE: 'Sin dispositivo',
};

/** Material icon paired with each status. */
export const VITAL_STATUS_ICON: Record<VitalStatus, string> = {
  NORMAL: 'check_circle',
  WARNING: 'error_outline',
  CRITICAL: 'warning',
  NO_SIGNAL: 'signal_wifi_off',
  NO_DEVICE: 'sensors_off',
};
