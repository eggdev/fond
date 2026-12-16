export type AppearanceMode = 'system' | 'light' | 'dark';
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
};

export type ShareTextOutcome = 'shared' | 'copied' | 'unavailable';

const APPEARANCE_STORAGE_KEY = 'fond.appearance';
const WEIGHT_UNIT_STORAGE_KEY = 'fond.weight-unit';
const LB_PER_KG = 2.20462;

const unavailableStatus: HealthAuthStatus = {
  available: false,
  authorized: false,
  status: 'unavailable',
};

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

export async function writeHealthMeal(payload: {
  readonly title: string;
  readonly kcal: number;
  readonly proteinG: number;
  readonly carbsG: number;
  readonly fatG: number;
  readonly dateIso?: string;
}): Promise<boolean> {
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['writeHealthNutrition'];
    if (typeof fn !== 'function') {
      return false;
    }
    const ok: unknown = await Promise.resolve(Reflect.apply(fn, nativeMod, [payload]));
    return ok === true;
  } catch {
    return false;
  }
}

export async function writeHealthWaterOz(fluidOz: number, dateIso?: string): Promise<boolean> {
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['writeHealthWater'];
    if (typeof fn !== 'function') {
      return false;
    }
    const ok: unknown = await Promise.resolve(
      Reflect.apply(fn, nativeMod, [fluidOz, dateIso ?? null]),
    );
    return ok === true;
  } catch {
    return false;
  }
}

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

export function readSavedAppearance(): AppearanceMode {
  const saved = readStorage(APPEARANCE_STORAGE_KEY);
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
}

function matchesDarkPreference(): boolean {
  const matchMedia: unknown = Reflect.get(globalThis, 'matchMedia');
  if (typeof matchMedia !== 'function') {
    return false;
  }
  const result: unknown = Reflect.apply(matchMedia, globalThis, ['(prefers-color-scheme: dark)']);
  return isRecord(result) && result['matches'] === true;
}

function applyWebDocumentAppearance(mode: AppearanceMode): void {
  const doc: unknown = Reflect.get(globalThis, 'document');
  if (!isRecord(doc)) {
    return;
  }
  const { documentElement: root } = doc;
  if (!isRecord(root)) {
    return;
  }
  const { dataset, classList } = root;
  if (isRecord(dataset)) {
    if (mode === 'system') {
      delete dataset['theme'];
    } else {
      dataset['theme'] = mode;
    }
  }
  if (!isRecord(classList)) {
    return;
  }
  const useDark = mode === 'dark' || (mode === 'system' && matchesDarkPreference());
  if (useDark && typeof classList['add'] === 'function') {
    Reflect.apply(classList['add'], classList, ['dark']);
  } else if (!useDark && typeof classList['remove'] === 'function') {
    Reflect.apply(classList['remove'], classList, ['dark']);
  }
}

/** Persists appearance preference and applies it to Web DOM and iOS native windows. */
export function applyAppearance(mode: AppearanceMode): AppearanceMode {
  writeStorage(APPEARANCE_STORAGE_KEY, mode);
  applyWebDocumentAppearance(mode);
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['setAppearance'];
    if (typeof fn === 'function') {
      Reflect.apply(fn, nativeMod, [mode]);
    }
  } catch {
    // Ignore native override failure when running outside iOS.
  }
  return mode;
}

export function readSavedWeightUnit(): WeightUnit {
  return readStorage(WEIGHT_UNIT_STORAGE_KEY) === 'kg' ? 'kg' : 'lb';
}

export function saveWeightUnit(unit: WeightUnit): WeightUnit {
  writeStorage(WEIGHT_UNIT_STORAGE_KEY, unit);
  return unit;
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

/** Shares text via iOS share sheet / Web Share API, falling back to clipboard copy. */
export async function shareOrCopyText(text: string): Promise<ShareTextOutcome> {
  try {
    const nativeMod = getFondNativeModule();
    const shareFn = nativeMod?.['shareText'];
    if (typeof shareFn === 'function') {
      const ok: unknown = await Promise.resolve(Reflect.apply(shareFn, nativeMod, [text]));
      if (ok === true) {
        return 'shared';
      }
    }
  } catch {
    // Fall through to Web share/clipboard.
  }
  const nav: unknown = Reflect.get(globalThis, 'navigator');
  if (isRecord(nav)) {
    const { clipboard } = nav;
    if (isRecord(clipboard)) {
      const writeText = Reflect.get(clipboard, 'writeText');
      if (typeof writeText === 'function') {
        try {
          await Promise.resolve(Reflect.apply(writeText, clipboard, [text]));
          return 'copied';
        } catch {
          return 'unavailable';
        }
      }
    }
  }
  return 'unavailable';
}

const CHAT_THREAD_STORAGE_KEY = 'fond.chat-thread';

export function readSavedChatJson(): string | null {
  return readStorage(CHAT_THREAD_STORAGE_KEY);
}

export function saveChatJson(raw: string): void {
  writeStorage(CHAT_THREAD_STORAGE_KEY, raw);
}
