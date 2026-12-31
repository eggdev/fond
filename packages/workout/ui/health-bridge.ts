import type { HeartRateSplitModel, HrvStatistic } from '@repo/workout/types/heart-rate';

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
  readonly requested?: boolean;
  readonly canWriteWorkouts?: boolean;
  readonly canWriteWeight?: boolean;
  readonly readOnly?: boolean;
  readonly error?: string;
};

export type HealthDaySummary = {
  readonly date: string;
  readonly weightLb?: number | undefined;
  readonly bodyFatPct?: number | undefined;
  readonly steps?: number | undefined;
  readonly activeKcal?: number | undefined;
  readonly restingKcal?: number | undefined;
  readonly sleepHours?: number | undefined;
  readonly waterOz?: number | undefined;
  readonly restingHrBpm?: number | undefined;
  readonly rhrSourceId?: string | undefined;
  readonly hrvMs?: number | undefined;
  readonly hrvStatistic?: HrvStatistic | undefined;
  readonly hrvSourceId?: string | undefined;
  readonly peakHrBpm?: number | undefined;
  readonly vo2Max?: number | undefined;
  readonly workoutMinutes?: number | undefined;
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
const ACTIVE_PROFILE_ID_KEY = 'fond.v2.active-profile-id';
const LB_PER_KG = 2.20462;
const unavailableStatus: HealthAuthStatus = {
  available: false,
  authorized: false,
  status: 'unavailable',
};
const memoryGoalsByKey = new Map<string, PersonalGoals>();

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
  const { error, requested, canWriteWorkouts, canWriteWeight, readOnly } = raw;
  return {
    available,
    authorized,
    status,
    ...(typeof requested === 'boolean' ? { requested } : {}),
    ...(typeof canWriteWorkouts === 'boolean' ? { canWriteWorkouts } : {}),
    ...(typeof canWriteWeight === 'boolean' ? { canWriteWeight } : {}),
    ...(typeof readOnly === 'boolean' ? { readOnly } : {}),
    ...(typeof error === 'string' && error.length > 0 ? { error } : {}),
  };
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function parseHrvStatistic(value: unknown): HrvStatistic | undefined {
  return value === 'rmssd' || value === 'sdnn' ? value : undefined;
}

function normalizeActivityFields(
  raw: globalThis.Record<string, unknown>,
): Partial<HealthDaySummary> {
  const weightLb = finiteNumber(raw['weightLb']);
  const bodyFatPct = finiteNumber(raw['bodyFatPct']);
  const steps = finiteNumber(raw['steps']);
  const activeKcal = finiteNumber(raw['activeKcal']);
  const restingKcal = finiteNumber(raw['restingKcal']);
  const sleepHours = finiteNumber(raw['sleepHours']);
  const waterOz = finiteNumber(raw['waterOz']);
  return {
    ...(weightLb === undefined ? {} : { weightLb }),
    ...(bodyFatPct === undefined ? {} : { bodyFatPct }),
    ...(steps === undefined ? {} : { steps: Math.round(steps) }),
    ...(activeKcal === undefined ? {} : { activeKcal: Math.round(activeKcal) }),
    ...(restingKcal === undefined ? {} : { restingKcal: Math.round(restingKcal) }),
    ...(sleepHours === undefined ? {} : { sleepHours }),
    ...(waterOz === undefined ? {} : { waterOz }),
  };
}

function normalizeVitalFields(raw: globalThis.Record<string, unknown>): Partial<HealthDaySummary> {
  const restingHrBpm = finiteNumber(raw['restingHrBpm']);
  const rhrSourceId = nonEmptyString(raw['rhrSourceId']);
  const hrvMs = finiteNumber(raw['hrvMs']);
  const hrvStatistic = parseHrvStatistic(raw['hrvStatistic']);
  const hrvSourceId = nonEmptyString(raw['hrvSourceId']);
  const peakHrBpm = finiteNumber(raw['peakHrBpm']);
  const vo2Max = finiteNumber(raw['vo2Max']);
  const workoutMinutes = finiteNumber(raw['workoutMinutes']);
  return {
    ...(restingHrBpm === undefined ? {} : { restingHrBpm: Math.round(restingHrBpm) }),
    ...(rhrSourceId === undefined ? {} : { rhrSourceId }),
    ...(hrvMs === undefined ? {} : { hrvMs: Math.round(hrvMs) }),
    ...(hrvStatistic === undefined ? {} : { hrvStatistic }),
    ...(hrvSourceId === undefined ? {} : { hrvSourceId }),
    ...(peakHrBpm === undefined ? {} : { peakHrBpm: Math.round(peakHrBpm) }),
    ...(vo2Max === undefined ? {} : { vo2Max: Math.round(vo2Max * 10) / 10 }),
    ...(workoutMinutes === undefined ? {} : { workoutMinutes: Math.round(workoutMinutes) }),
  };
}

export function normalizeHealthDaySummary(raw: unknown): HealthDaySummary | undefined {
  if (!isRecord(raw) || typeof raw['date'] !== 'string' || raw['date'].length === 0) {
    return undefined;
  }
  return {
    date: raw['date'],
    ...normalizeActivityFields(raw),
    ...normalizeVitalFields(raw),
  };
}

/** True when any day in the window contains at least one HealthKit metric value. */
export function hasHealthMetrics(days: ReadonlyArray<HealthDaySummary>): boolean {
  return days.some(
    (day) =>
      day.steps !== undefined ||
      day.activeKcal !== undefined ||
      day.restingKcal !== undefined ||
      day.weightLb !== undefined ||
      day.bodyFatPct !== undefined ||
      day.sleepHours !== undefined ||
      day.restingHrBpm !== undefined ||
      day.hrvMs !== undefined ||
      day.peakHrBpm !== undefined ||
      day.vo2Max !== undefined ||
      day.workoutMinutes !== undefined,
  );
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

/** Reads authoritative HealthKit status using iOS request-status query when available. */
export async function readHealthStatusAsync(): Promise<HealthAuthStatus> {
  try {
    const nativeMod = getFondNativeModule();
    const asyncFn = nativeMod?.['healthStatusAsync'];
    if (typeof asyncFn === 'function') {
      const raw: unknown = await Promise.resolve(Reflect.apply(asyncFn, nativeMod, []));
      return normalizeStatus(raw);
    }
    return readHealthStatus();
  } catch {
    return readHealthStatus();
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

/** Opens iOS Settings for Fond so the user can manage Apple Health permissions. */
export async function openHealthSettings(): Promise<boolean> {
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['openHealthSettings'];
    if (typeof fn !== 'function') {
      return false;
    }
    const ok: unknown = await Promise.resolve(Reflect.apply(fn, nativeMod, []));
    return ok === true;
  } catch {
    return false;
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
      .map(normalizeHealthDaySummary)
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
  readonly archetype?: string;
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
    if (isRecord(storage) && typeof storage['getItem'] === 'function') {
      const val: unknown = Reflect.apply(storage['getItem'], storage, [key]);
      if (typeof val === 'string') {
        return val;
      }
    }
  } catch {
    // Fall through to native storage.
  }
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['getStorageItem'];
    if (typeof fn === 'function') {
      const val: unknown = Reflect.apply(fn, nativeMod, [key]);
      return typeof val === 'string' ? val : null;
    }
  } catch {
    // Native storage unavailable.
  }
  return null;
}

function writeStorage(key: string, value: string): void {
  try {
    const storage: unknown = Reflect.get(globalThis, 'localStorage');
    if (isRecord(storage) && typeof storage['setItem'] === 'function') {
      Reflect.apply(storage['setItem'], storage, [key, value]);
      return;
    }
  } catch {
    // Fall through to native storage.
  }
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['setStorageItem'];
    if (typeof fn === 'function') {
      Reflect.apply(fn, nativeMod, [key, value]);
    }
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

function activeGoalsStorageKey(): string {
  const id = readStorage(ACTIVE_PROFILE_ID_KEY)?.trim() ?? '';
  return id.length > 0 ? `${GOALS_STORAGE_KEY}.${id}` : GOALS_STORAGE_KEY;
}

export function readSavedPersonalGoals(): PersonalGoals {
  const key = activeGoalsStorageKey();
  const raw =
    readStorage(key) ?? (key === GOALS_STORAGE_KEY ? null : readStorage(GOALS_STORAGE_KEY));
  if (raw !== null) {
    try {
      const normalized = normalizePersonalGoals(JSON.parse(raw));
      memoryGoalsByKey.set(key, normalized);
      return normalized;
    } catch {
      return memoryGoalsByKey.get(key) ?? DEFAULT_PERSONAL_GOALS;
    }
  }
  return memoryGoalsByKey.get(key) ?? DEFAULT_PERSONAL_GOALS;
}

export function savePersonalGoals(goals: PersonalGoals): PersonalGoals {
  const key = activeGoalsStorageKey();
  const normalized = normalizePersonalGoals(goals);
  memoryGoalsByKey.set(key, normalized);
  writeStorage(key, JSON.stringify(normalized));
  return normalized;
}

export function convertWeightFromLb(weightLb: number, unit: WeightUnit): number {
  return Math.round((unit === 'kg' ? weightLb / LB_PER_KG : weightLb) * 10) / 10;
}

export function formatWeight(weightLb: number, unit: WeightUnit): string {
  return `${convertWeightFromLb(weightLb, unit).toFixed(1)} ${unit}`;
}

export function parseWeightInputToLb(raw: string, unit: WeightUnit): number | null {
  const parsed = Number(raw.trim());
  if (raw.trim().length === 0 || !Number.isFinite(parsed) || parsed <= 0 || parsed > 1000) {
    return null;
  }
  return Math.round((unit === 'kg' ? parsed * LB_PER_KG : parsed) * 10) / 10;
}
