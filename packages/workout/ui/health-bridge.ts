import type { HeartRateSplitModel } from '@repo/workout/types/heart-rate';

export type WeightUnit = 'lb' | 'kg';

export type HealthPermissionState =
  | 'unavailable'
  | 'notDetermined'
  | 'sharingAuthorized'
  | 'sharingDenied';

export type HealthAuthStatus = {
  readonly available: boolean;
  readonly authorized: boolean;
  readonly status: HealthPermissionState;
  readonly error?: string;
};

export type HealthDaySummary = {
  readonly date: string;
  readonly weightLb?: number;
  readonly bodyFatPct?: number;
  readonly steps?: number;
  readonly activeKcal?: number;
  readonly restingKcal?: number;
  readonly sleepHours?: number;
  readonly waterOz?: number;
  readonly restingHrBpm?: number;
  readonly hrvMs?: number;
  readonly peakHrBpm?: number;
  readonly vo2Max?: number;
};

export type PersonalGoals = {
  readonly targetSessionMinutes: number;
  readonly dailyStepsGoal: number;
  readonly dailyActiveKcalGoal: number;
  readonly targetWeightLb: number | null;
  readonly weightUnit: WeightUnit;
  readonly autoExportWorkouts: boolean;
  readonly manualWeightLb: number | null;
  readonly manualWeightDate: string | null;
  readonly ageYears: number;
  readonly manualRestingHrBpm: number | null;
  readonly manualMaxHrBpm: number | null;
  readonly hrSplitModel: HeartRateSplitModel;
  readonly hrAutoAdapt: boolean;
};

export const DEFAULT_PERSONAL_GOALS: PersonalGoals = {
  targetSessionMinutes: 30,
  dailyStepsGoal: 8000,
  dailyActiveKcalGoal: 450,
  targetWeightLb: null,
  weightUnit: 'lb',
  autoExportWorkouts: true,
  manualWeightLb: null,
  manualWeightDate: null,
  ageYears: 34,
  manualRestingHrBpm: null,
  manualMaxHrBpm: null,
  hrSplitModel: 'hybrid',
  hrAutoAdapt: true,
};

const GOALS_STORAGE_KEY = 'fond.v2.personal-goals';
const LB_PER_KG = 2.20462;

const unavailableStatus: HealthAuthStatus = {
  available: false,
  authorized: false,
  status: 'unavailable',
};

let memoryGoalsFallback: PersonalGoals | null = null;

function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getFondNativeModule(): globalThis.Record<string, unknown> | undefined {
  const expo: unknown = Reflect.get(globalThis, 'expo');
  if (!isRecord(expo)) {
    return undefined;
  }
  const { modules } = expo;
  if (!isRecord(modules)) {
    return undefined;
  }
  const { FondNative: fondNative } = modules;
  return isRecord(fondNative) ? fondNative : undefined;
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function normalizeStatus(raw: unknown): HealthAuthStatus {
  if (!isRecord(raw)) {
    return unavailableStatus;
  }
  const rawState = raw['status'];
  const status: HealthPermissionState =
    rawState === 'notDetermined' || rawState === 'sharingAuthorized' || rawState === 'sharingDenied'
      ? rawState
      : 'unavailable';
  const available = raw['available'] === true;
  const authorized = raw['authorized'] === true;
  const { error } = raw;
  return typeof error === 'string'
    ? { available, authorized, status, error }
    : { available, authorized, status };
}

function normalizeDaySummary(raw: unknown): HealthDaySummary | undefined {
  if (!isRecord(raw) || typeof raw['date'] !== 'string' || raw['date'].length === 0) {
    return undefined;
  }
  const weightLb = finiteNumber(raw['weightLb']);
  const bodyFatPct = finiteNumber(raw['bodyFatPct']);
  const steps = finiteNumber(raw['steps']);
  const activeKcal = finiteNumber(raw['activeKcal']);
  const restingKcal = finiteNumber(raw['restingKcal']);
  const sleepHours = finiteNumber(raw['sleepHours']);
  const waterOz = finiteNumber(raw['waterOz']);
  const restingHrBpm = finiteNumber(raw['restingHrBpm']);
  const hrvMs = finiteNumber(raw['hrvMs']);
  const peakHrBpm = finiteNumber(raw['peakHrBpm']);
  const vo2Max = finiteNumber(raw['vo2Max']);
  return {
    date: raw['date'],
    ...(weightLb === undefined ? {} : { weightLb }),
    ...(bodyFatPct === undefined ? {} : { bodyFatPct }),
    ...(steps === undefined ? {} : { steps: Math.round(steps) }),
    ...(activeKcal === undefined ? {} : { activeKcal: Math.round(activeKcal) }),
    ...(restingKcal === undefined ? {} : { restingKcal: Math.round(restingKcal) }),
    ...(sleepHours === undefined ? {} : { sleepHours }),
    ...(waterOz === undefined ? {} : { waterOz }),
    ...(restingHrBpm === undefined ? {} : { restingHrBpm: Math.round(restingHrBpm) }),
    ...(hrvMs === undefined ? {} : { hrvMs: Math.round(hrvMs) }),
    ...(peakHrBpm === undefined ? {} : { peakHrBpm: Math.round(peakHrBpm) }),
    ...(vo2Max === undefined ? {} : { vo2Max: Math.round(vo2Max * 10) / 10 }),
  };
}

/** True when running inside native iOS with the FondNative HealthKit bridge loaded. */
export function hasHealthKitBridge(): boolean {
  const nativeMod = getFondNativeModule();
  return typeof nativeMod?.['healthStatus'] === 'function';
}

/** Reads synchronous HealthKit availability and share authorization status. */
export function readHealthStatus(): HealthAuthStatus {
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['healthStatus'];
    if (typeof fn !== 'function') {
      return unavailableStatus;
    }
    return normalizeStatus(Reflect.apply(fn, nativeMod, []));
  } catch {
    return unavailableStatus;
  }
}

/** Requests Apple Health read and write permissions on iOS. */
export async function requestHealthAuthorization(): Promise<HealthAuthStatus> {
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['requestHealthAccess'];
    if (typeof fn !== 'function') {
      return unavailableStatus;
    }
    const raw: unknown = await Promise.resolve(Reflect.apply(fn, nativeMod, []));
    return normalizeStatus(raw);
  } catch {
    return unavailableStatus;
  }
}

/** Reads aggregated HealthKit daily vitals for the trailing `days` local dates (1-14). */
export async function readHealthDailyWindow(days = 7): Promise<ReadonlyArray<HealthDaySummary>> {
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['readHealthWindow'];
    if (typeof fn !== 'function') {
      return [];
    }
    const clamped = Math.max(1, Math.min(14, Math.round(days)));
    const raw: unknown = await Promise.resolve(Reflect.apply(fn, nativeMod, [clamped]));
    if (!globalThis.Array.isArray(raw)) {
      return [];
    }
    return raw
      .map(normalizeDaySummary)
      .filter((entry): entry is HealthDaySummary => entry !== undefined);
  } catch {
    return [];
  }
}

/** Saves a body weight measurement (in pounds) to Apple Health when available. */
export async function writeHealthWeightLb(weightLb: number, dateIso?: string): Promise<boolean> {
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['writeHealthWeight'];
    if (typeof fn !== 'function') {
      return false;
    }
    const ok: unknown = await Promise.resolve(
      Reflect.apply(fn, nativeMod, [weightLb, dateIso ?? null]),
    );
    return ok === true;
  } catch {
    return false;
  }
}

/** Saves a completed workout session to Apple Health when available. */
export async function writeHealthWorkoutSession(payload: {
  readonly title: string;
  readonly durationMinutes: number;
  readonly activeKcal?: number;
  readonly completedAtIso?: string;
}): Promise<boolean> {
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['writeHealthWorkout'];
    if (typeof fn !== 'function') {
      return false;
    }
    const ok: unknown = await Promise.resolve(Reflect.apply(fn, nativeMod, [payload]));
    return ok === true;
  } catch {
    return false;
  }
}

function readStorage(key: string): string | null {
  try {
    const storage: unknown = Reflect.get(globalThis, 'localStorage');
    if (!isRecord(storage) || typeof storage['getItem'] !== 'function') {
      return null;
    }
    const val: unknown = Reflect.apply(storage['getItem'], storage, [key]);
    return typeof val === 'string' ? val : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    const storage: unknown = Reflect.get(globalThis, 'localStorage');
    if (!isRecord(storage) || typeof storage['setItem'] !== 'function') {
      return;
    }
    Reflect.apply(storage['setItem'], storage, [key, value]);
  } catch {
    // Private browsing or memory-only runtime.
  }
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = finiteNumber(value);
  if (num === undefined) {
    return fallback;
  }
  return Math.max(min, Math.min(max, Math.round(num)));
}

function parseOptionalWeight(value: unknown): number | null {
  const num = finiteNumber(value);
  if (num === undefined || num <= 0 || num > 1000) {
    return null;
  }
  return Math.round(num * 10) / 10;
}

function parseOptionalInt(value: unknown, min: number, max: number): number | null {
  const num = finiteNumber(value);
  if (num === undefined || num < min || num > max) {
    return null;
  }
  return Math.round(num);
}

function parseSplitModel(value: unknown): HeartRateSplitModel {
  if (value === 'cardio_first' || value === 'strength_first') {
    return value;
  }
  return 'hybrid';
}

export function normalizePersonalGoals(raw: unknown): PersonalGoals {
  if (!isRecord(raw)) {
    return DEFAULT_PERSONAL_GOALS;
  }
  return {
    targetSessionMinutes: clampInt(
      raw['targetSessionMinutes'],
      10,
      90,
      DEFAULT_PERSONAL_GOALS.targetSessionMinutes,
    ),
    dailyStepsGoal: clampInt(
      raw['dailyStepsGoal'],
      1000,
      50_000,
      DEFAULT_PERSONAL_GOALS.dailyStepsGoal,
    ),
    dailyActiveKcalGoal: clampInt(
      raw['dailyActiveKcalGoal'],
      100,
      4000,
      DEFAULT_PERSONAL_GOALS.dailyActiveKcalGoal,
    ),
    targetWeightLb: parseOptionalWeight(raw['targetWeightLb']),
    weightUnit: raw['weightUnit'] === 'kg' ? 'kg' : 'lb',
    autoExportWorkouts:
      typeof raw['autoExportWorkouts'] === 'boolean'
        ? raw['autoExportWorkouts']
        : DEFAULT_PERSONAL_GOALS.autoExportWorkouts,
    manualWeightLb: parseOptionalWeight(raw['manualWeightLb']),
    manualWeightDate:
      typeof raw['manualWeightDate'] === 'string' && raw['manualWeightDate'].length > 0
        ? raw['manualWeightDate']
        : null,
    ageYears: clampInt(raw['ageYears'], 16, 95, DEFAULT_PERSONAL_GOALS.ageYears),
    manualRestingHrBpm: parseOptionalInt(raw['manualRestingHrBpm'], 35, 115),
    manualMaxHrBpm: parseOptionalInt(raw['manualMaxHrBpm'], 130, 225),
    hrSplitModel: parseSplitModel(raw['hrSplitModel']),
    hrAutoAdapt:
      typeof raw['hrAutoAdapt'] === 'boolean'
        ? raw['hrAutoAdapt']
        : DEFAULT_PERSONAL_GOALS.hrAutoAdapt,
  };
}

/** Reads saved personal goals and metrics preferences from device storage. */
export function readSavedPersonalGoals(): PersonalGoals {
  const raw = readStorage(GOALS_STORAGE_KEY);
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw);
      const normalized = normalizePersonalGoals(parsed);
      memoryGoalsFallback = normalized;
      return normalized;
    } catch {
      return memoryGoalsFallback ?? DEFAULT_PERSONAL_GOALS;
    }
  }
  return memoryGoalsFallback ?? DEFAULT_PERSONAL_GOALS;
}

/** Persists personal goals and preferences to device storage. */
export function savePersonalGoals(goals: PersonalGoals): PersonalGoals {
  const normalized = normalizePersonalGoals(goals);
  memoryGoalsFallback = normalized;
  writeStorage(GOALS_STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

export function convertWeightFromLb(weightLb: number, unit: WeightUnit): number {
  const value = unit === 'kg' ? weightLb / LB_PER_KG : weightLb;
  return Math.round(value * 10) / 10;
}

export function formatWeight(weightLb: number, unit: WeightUnit): string {
  return `${convertWeightFromLb(weightLb, unit).toFixed(1)} ${unit}`;
}

export function parseWeightInputToLb(raw: string, unit: WeightUnit): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 1000) {
    return null;
  }
  const lb = unit === 'kg' ? parsed * LB_PER_KG : parsed;
  return Math.round(lb * 10) / 10;
}
