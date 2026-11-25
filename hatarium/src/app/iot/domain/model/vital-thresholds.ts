/** Inclusive range with outer limits that separate warning from critical. */
export interface VitalRange {
  /** Lower bound of the normal range. */
  min: number;
  /** Upper bound of the normal range. */
  max: number;
  /** Below this value the reading is critical (between criticalMin and min it is a warning). */
  criticalMin: number;
  /** Above this value the reading is critical (between max and criticalMax it is a warning). */
  criticalMax: number;
}

/** Vital-sign parameters for a species/age group. */
export interface VitalThresholds {
  heartRate: VitalRange;
  temperature: VitalRange;
}

export const ADULT_BOVINE_THRESHOLDS: VitalThresholds = {
  heartRate: { min: 48, max: 84, criticalMin: 40, criticalMax: 110 },
  temperature: { min: 38, max: 39.5, criticalMin: 37.5, criticalMax: 40.5 },
};

export const CALF_BOVINE_THRESHOLDS: VitalThresholds = {
  heartRate: { min: 70, max: 120, criticalMin: 55, criticalMax: 140 },
  temperature: { min: 38.5, max: 39.5, criticalMin: 38, criticalMax: 40.5 },
};

/** Resolves the thresholds for a species and age group (bovine is the default). */
export function thresholdsFor(_species: string, isCalf: boolean): VitalThresholds {
  return isCalf ? CALF_BOVINE_THRESHOLDS : ADULT_BOVINE_THRESHOLDS;
}
