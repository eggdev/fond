import type {
  AppleAuthenticationCredential,
  AppleAuthenticationScope,
  AppleAuthenticationSignInOptions,
} from 'expo-apple-authentication';
import type { CryptoDigestAlgorithm } from 'expo-crypto';

export type AppleSignInCredential = {
  readonly idToken: string;
  readonly nonce?: string | undefined;
  readonly firstName?: string | undefined;
  readonly lastName?: string | undefined;
  readonly email?: string | undefined;
};

export type AppleAuthModule = {
  readonly AppleAuthenticationScope: {
    readonly FULL_NAME: AppleAuthenticationScope;
    readonly EMAIL: AppleAuthenticationScope;
  };
  readonly isAvailableAsync: () => Promise<boolean>;
  readonly signInAsync: (
    options?: AppleAuthenticationSignInOptions,
  ) => Promise<Pick<AppleAuthenticationCredential, 'identityToken' | 'fullName' | 'email'>>;
};

export type CryptoModule = {
  readonly CryptoDigestAlgorithm: {
    readonly SHA256: CryptoDigestAlgorithm;
  };
  readonly randomUUID: () => string;
  readonly digestStringAsync: (algorithm: CryptoDigestAlgorithm, data: string) => Promise<string>;
};

export type AppleAuthDeps = {
  readonly loadAppleAuth: () => Promise<AppleAuthModule>;
  readonly loadCrypto: () => Promise<CryptoModule>;
};

const defaultDeps: AppleAuthDeps = {
  loadAppleAuth: () => import('expo-apple-authentication'),
  loadCrypto: () => import('expo-crypto'),
};

function isCancelError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'ERR_REQUEST_CANCELED'
  );
}

function normalizeOptionalString(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Builds the native Apple Sign In adapter around lazy module loaders so tests
 * can exercise nonce hashing, cancellation, and credential normalization without
 * native iOS modules loaded.
 */
export function createAppleAuth(deps: AppleAuthDeps = defaultDeps) {
  return {
    isAppleSignInAvailable: async (): Promise<boolean> => {
      try {
        const appleAuth = await deps.loadAppleAuth();
        if (typeof appleAuth.isAvailableAsync !== 'function') {
          return false;
        }
        return Boolean(await appleAuth.isAvailableAsync());
      } catch {
        return false;
      }
    },

    requestAppleCredential: async (): Promise<AppleSignInCredential | null> => {
      const [appleAuth, expoCrypto] = await Promise.all([deps.loadAppleAuth(), deps.loadCrypto()]);
      const rawNonce = expoCrypto.randomUUID();
      const hashedNonce = await expoCrypto.digestStringAsync(
        expoCrypto.CryptoDigestAlgorithm.SHA256,
        rawNonce,
      );

      let credential: Pick<AppleAuthenticationCredential, 'identityToken' | 'fullName' | 'email'>;
      try {
        credential = await appleAuth.signInAsync({
          requestedScopes: [
            appleAuth.AppleAuthenticationScope.FULL_NAME,
            appleAuth.AppleAuthenticationScope.EMAIL,
          ],
          nonce: hashedNonce,
        });
      } catch (error) {
        if (isCancelError(error)) {
          return null;
        }
        throw error;
      }

      const idToken = credential.identityToken?.trim() ?? '';
      if (idToken.length === 0) {
        throw new Error('Apple did not return an identity token. Try again.');
      }

      const firstName = normalizeOptionalString(credential.fullName?.givenName);
      const lastName = normalizeOptionalString(credential.fullName?.familyName);
      const email = normalizeOptionalString(credential.email);

      return {
        idToken,
        nonce: rawNonce,
        ...(firstName ? { firstName } : {}),
        ...(lastName ? { lastName } : {}),
        ...(email ? { email } : {}),
      };
    },
  };
}

const defaultAppleAuth = createAppleAuth(defaultDeps);

/** Reports whether native Sign in with Apple is available on the current device. */
export function isAppleSignInAvailable(): Promise<boolean> {
  return defaultAppleAuth.isAppleSignInAvailable();
}

/** Prompts the native Sign in with Apple sheet with a SHA-256 nonce and normalizes the credential. */
export function requestAppleCredential(): Promise<AppleSignInCredential | null> {
  return defaultAppleAuth.requestAppleCredential();
}
