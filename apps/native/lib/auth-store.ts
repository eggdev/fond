const KEY = 'fond.auth.token';

let memoryToken: string | null = null;

type SecureStoreOptions = {
  readonly keychainAccessible: number;
};

type SecureStoreApi = {
  readonly AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY?: number | undefined;
  readonly isAvailableAsync?: () => Promise<boolean>;
  readonly getItemAsync: (key: string) => Promise<string | null>;
  readonly setItemAsync: (
    key: string,
    value: string,
    options?: SecureStoreOptions,
  ) => Promise<void>;
  readonly deleteItemAsync: (key: string) => Promise<void>;
};

let cachedStore: Promise<SecureStoreApi | null> | undefined;

async function loadSecureStore(): Promise<SecureStoreApi | null> {
  try {
    const mod: SecureStoreApi = await import('expo-secure-store');
    if (typeof mod.isAvailableAsync === 'function' && !(await mod.isAvailableAsync())) {
      return null;
    }
    if (
      typeof mod.getItemAsync !== 'function' ||
      typeof mod.setItemAsync !== 'function' ||
      typeof mod.deleteItemAsync !== 'function'
    ) {
      return null;
    }
    return mod;
  } catch {
    return null;
  }
}

function secureStore(): Promise<SecureStoreApi | null> {
  cachedStore ??= loadSecureStore();
  return cachedStore;
}

function normalizeToken(token: string | null): string | null {
  const trimmed = token?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

/** Reads the persisted BetterAuth bearer token from Keychain (with an in-memory fallback in tests). */
export async function getAuthToken(): Promise<string | null> {
  const store = await secureStore();
  if (!store) {
    return memoryToken;
  }
  try {
    const stored = normalizeToken(await store.getItemAsync(KEY));
    memoryToken = stored;
    return stored;
  } catch {
    return memoryToken;
  }
}

/** Persists or clears the BetterAuth bearer token in Keychain (with an in-memory fallback in tests). */
export async function setAuthToken(token: string | null): Promise<void> {
  const normalized = normalizeToken(token);
  memoryToken = normalized;
  const store = await secureStore();
  if (!store) {
    return;
  }
  try {
    const options: SecureStoreOptions | undefined =
      store.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY === undefined
        ? undefined
        : { keychainAccessible: store.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
    await (normalized === null
      ? store.deleteItemAsync(KEY)
      : store.setItemAsync(KEY, normalized, options));
  } catch {
    // Keep memoryToken when Keychain is unavailable (e.g. locked device or unsigned simulator).
  }
}
