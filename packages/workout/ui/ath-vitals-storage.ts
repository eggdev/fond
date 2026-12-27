import * as HealthBridge from '@repo/workout/ui/health-bridge';
import type { HealthDaySummary } from '@repo/workout/ui/health-bridge';

const ATH_VITALS_STORAGE_KEY = 'fond.v2.ath-imported-vitals';
let memoryAthVitalsFallback: ReadonlyArray<HealthDaySummary> = [];

function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getFondNativeModule(): globalThis.Record<string, unknown> | undefined {
  const expo: unknown = Reflect.get(globalThis, 'expo');
  if (!isRecord(expo) || !isRecord(expo['modules'])) {
    return undefined;
  }
  const mod = expo['modules']['FondNative'];
  return isRecord(mod) ? mod : undefined;
}

function readDeviceStorage(key: string): string | null {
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

function writeDeviceStorage(key: string, value: string): void {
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
    // Memory-only runtime.
  }
}

/** Reads imported Athletic Standard trailing daily vitals from device storage. */
export function readImportedAthVitals(): ReadonlyArray<HealthDaySummary> {
  const raw = readDeviceStorage(ATH_VITALS_STORAGE_KEY);
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (globalThis.Array.isArray(parsed)) {
        const normalized = parsed
          .map(HealthBridge.normalizeHealthDaySummary)
          .filter((entry): entry is HealthDaySummary => entry !== undefined);
        memoryAthVitalsFallback = normalized;
        return normalized;
      }
    } catch {
      return memoryAthVitalsFallback;
    }
  }
  return memoryAthVitalsFallback;
}

/** Persists imported Athletic Standard trailing daily vitals (14 most recent dates). */
export function saveImportedAthVitals(
  days: ReadonlyArray<HealthDaySummary>,
): ReadonlyArray<HealthDaySummary> {
  const byDate = new Map<string, HealthDaySummary>();
  for (const existing of readImportedAthVitals()) {
    byDate.set(existing.date, existing);
  }
  for (const incoming of days) {
    const clean = HealthBridge.normalizeHealthDaySummary(incoming);
    if (clean !== undefined) {
      const prev = byDate.get(clean.date);
      byDate.set(clean.date, prev === undefined ? clean : { ...prev, ...clean });
    }
  }
  const merged = [...byDate.values()].toSorted((a, b) => a.date.localeCompare(b.date)).slice(-14);
  memoryAthVitalsFallback = merged;
  writeDeviceStorage(ATH_VITALS_STORAGE_KEY, JSON.stringify(merged));
  return merged;
}

/** Clears cached Athletic Standard vitals in tests. */
export function clearImportedAthVitals(): void {
  memoryAthVitalsFallback = [];
  writeDeviceStorage(ATH_VITALS_STORAGE_KEY, '[]');
}

/**
 * Merges live Apple HealthKit days with imported Athletic Standard days without pooling
 * HRV statistics or resting HR baselines across devices.
 */
export function mergeHealthAndAthDays(
  healthKitDays: ReadonlyArray<HealthDaySummary>,
  athDays: ReadonlyArray<HealthDaySummary>,
): HealthDaySummary[] {
  if (athDays.length === 0) {
    return [...healthKitDays];
  }
  const taggedHealthKit: HealthDaySummary[] = healthKitDays.map((day): HealthDaySummary => ({
    ...day,
    ...(day.restingHrBpm !== undefined && day.rhrSourceId === undefined
      ? { rhrSourceId: 'apple-healthkit' }
      : {}),
    ...(day.hrvMs !== undefined && day.hrvStatistic === undefined
      ? { hrvStatistic: 'sdnn', hrvSourceId: 'apple-healthkit' }
      : {}),
  }));
  if (taggedHealthKit.length === 0) {
    return [...athDays];
  }
  const byDate = new Map<string, HealthDaySummary>();
  for (const day of athDays) {
    byDate.set(day.date, day);
  }
  for (const hk of taggedHealthKit) {
    const ath = byDate.get(hk.date);
    byDate.set(hk.date, ath === undefined ? hk : { ...ath, ...hk });
  }
  return [...byDate.values()].toSorted((a, b) => a.date.localeCompare(b.date)).slice(-14);
}
