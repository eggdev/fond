import type { AuthUser, SavedProfile } from '@repo/identity/types/auth';

const PROFILES_STORAGE_KEY = 'fond.v2.auth-profiles';
const ACTIVE_PROFILE_ID_KEY = 'fond.v2.active-profile-id';

type StoredProfileEntry = {
  readonly user: AuthUser;
  readonly sessionToken: string | null;
  readonly addedAtMs: number;
};

type StoredProfileState = {
  readonly activeUserId: string | null;
  readonly profiles: ReadonlyArray<StoredProfileEntry>;
};

let memoryState: StoredProfileState | null = null;
const resetListeners = new Set<() => void>();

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

function readRaw(key: string): string | null {
  try {
    const storage: unknown = Reflect.get(globalThis, 'localStorage');
    if (isRecord(storage) && typeof storage['getItem'] === 'function') {
      const value: unknown = Reflect.apply(storage['getItem'], storage, [key]);
      if (typeof value === 'string') {
        return value;
      }
    }
  } catch {
    // Fall through to native storage.
  }
  try {
    const nativeMod = getFondNativeModule();
    const fn = nativeMod?.['getStorageItem'];
    if (typeof fn === 'function') {
      const value: unknown = Reflect.apply(fn, nativeMod, [key]);
      return typeof value === 'string' ? value : null;
    }
  } catch {
    // Native storage unavailable.
  }
  return null;
}

function writeRaw(key: string, value: string): void {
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
    // Memory-only fallback.
  }
}

function parseUser(raw: unknown): AuthUser | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const { id, name, email, organizationId } = raw;
  if (
    typeof id !== 'string' ||
    id.length === 0 ||
    typeof email !== 'string' ||
    email.length === 0
  ) {
    return undefined;
  }
  return {
    id,
    name: typeof name === 'string' && name.length > 0 ? name : email,
    email,
    organizationId:
      typeof organizationId === 'string' && organizationId.length > 0 ? organizationId : id,
  };
}

function parseEntry(raw: unknown): StoredProfileEntry | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const user = parseUser(raw['user']);
  if (!user) {
    return undefined;
  }
  const rawToken = raw['sessionToken'];
  const sessionToken = typeof rawToken === 'string' && rawToken.length > 0 ? rawToken : null;
  const rawAdded = raw['addedAtMs'];
  const addedAtMs = typeof rawAdded === 'number' && Number.isFinite(rawAdded) ? rawAdded : 0;
  return { user, sessionToken, addedAtMs };
}

function readState(): StoredProfileState {
  const raw = readRaw(PROFILES_STORAGE_KEY);
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isRecord(parsed)) {
        const rawProfiles = parsed['profiles'];
        const profiles = globalThis.Array.isArray(rawProfiles)
          ? rawProfiles
              .map(parseEntry)
              .filter((entry): entry is StoredProfileEntry => entry !== undefined)
          : [];
        const rawActive = parsed['activeUserId'];
        const activeUserId =
          typeof rawActive === 'string' && profiles.some((entry) => entry.user.id === rawActive)
            ? rawActive
            : null;
        memoryState = { activeUserId, profiles };
        return memoryState;
      }
    } catch {
      // Ignore corrupt storage entries.
    }
  }
  return memoryState ?? { activeUserId: null, profiles: [] };
}

function writeState(next: StoredProfileState): StoredProfileState {
  memoryState = next;
  writeRaw(PROFILES_STORAGE_KEY, JSON.stringify(next));
  writeRaw(ACTIVE_PROFILE_ID_KEY, next.activeUserId ?? '');
  return next;
}

export function listSavedProfiles(): ReadonlyArray<SavedProfile> {
  return readState().profiles.map((entry) => ({
    user: entry.user,
    hasToken: entry.sessionToken !== null,
    addedAtMs: entry.addedAtMs,
  }));
}

export function getActiveProfileUserId(): string | null {
  return readState().activeUserId;
}

export function getActiveSessionToken(): string | null {
  const state = readState();
  if (!state.activeUserId) {
    return null;
  }
  const active = state.profiles.find((entry) => entry.user.id === state.activeUserId);
  return active?.sessionToken ?? null;
}

export function getProfileSessionToken(userId: string): string | null {
  const entry = readState().profiles.find((item) => item.user.id === userId);
  return entry?.sessionToken ?? null;
}

export function getActiveAuthHeaders(): Readonly<globalThis.Record<string, string>> {
  const token = getActiveSessionToken();
  return token ? { authorization: `Bearer ${token}` } : {};
}

export function saveAuthenticatedProfile(
  user: AuthUser,
  sessionToken: string | null,
  addedAtMs = 0,
): ReadonlyArray<SavedProfile> {
  const state = readState();
  const existing = state.profiles.find((entry) => entry.user.id === user.id);
  const nextEntry: StoredProfileEntry = {
    user,
    sessionToken: sessionToken ?? existing?.sessionToken ?? null,
    addedAtMs: existing?.addedAtMs ?? addedAtMs,
  };
  const nextProfiles = [...state.profiles.filter((entry) => entry.user.id !== user.id), nextEntry];
  writeState({ activeUserId: user.id, profiles: nextProfiles });
  return listSavedProfiles();
}

export function activateStoredProfile(userId: string): boolean {
  const state = readState();
  if (!state.profiles.some((entry) => entry.user.id === userId)) {
    return false;
  }
  writeState({ activeUserId: userId, profiles: state.profiles });
  return true;
}

export function clearActiveProfile(): void {
  const state = readState();
  writeState({ activeUserId: null, profiles: state.profiles });
}

export function removeStoredProfile(userId: string): ReadonlyArray<SavedProfile> {
  const state = readState();
  const nextProfiles = state.profiles.filter((entry) => entry.user.id !== userId);
  const activeUserId = state.activeUserId === userId ? null : state.activeUserId;
  writeState({ activeUserId, profiles: nextProfiles });
  return listSavedProfiles();
}

export function subscribeSessionReset(listener: () => void): () => void {
  resetListeners.add(listener);
  return () => {
    resetListeners.delete(listener);
  };
}

export function notifySessionReset(): void {
  for (const listener of resetListeners) {
    listener();
  }
}

export function resetProfileStoreForTests(): void {
  memoryState = { activeUserId: null, profiles: [] };
  writeRaw(PROFILES_STORAGE_KEY, JSON.stringify(memoryState));
  writeRaw(ACTIVE_PROFILE_ID_KEY, '');
}
