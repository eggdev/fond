import * as AuthHttp from '@repo/identity/runtime/auth-http';
import type {
  AppleSignInCredential,
  AuthResult,
  AuthUser,
  SignInInput,
  SignUpInput,
} from '@repo/identity/types/auth';
import * as Auth from '@repo/identity/ui/auth';
import { Effect, Layer, Option } from 'effect';

export const SESSION_TIMEOUT_MS = 5000;

export type SessionCheckResult =
  | { readonly status: 'valid'; readonly user: AuthUser }
  | { readonly status: 'unauthorized' }
  | { readonly status: 'offline' };

export type AuthClientWebOptions = {
  readonly onAuthChanged?: (user: AuthUser | null) => void;
  readonly sessionTimeoutMs?: number | undefined;
};

export type AuthClientNativeOptions = {
  readonly baseUrl: string;
  readonly getToken: () => Promise<string | null>;
  readonly setToken: (token: string | null) => Promise<void>;
  readonly onAuthChanged?: (user: AuthUser | null, token: string | null) => void;
  readonly isAppleAvailable?: (() => Promise<boolean>) | undefined;
  readonly requestAppleCredential?: (() => Promise<AppleSignInCredential | null>) | undefined;
  readonly sessionTimeoutMs?: number | undefined;
};

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function evaluateSessionResponse(response: Response): Promise<SessionCheckResult> {
  if (response.status === 401 || response.status === 403) {
    return { status: 'unauthorized' };
  }
  if (!response.ok) {
    return { status: 'offline' };
  }
  const payload = await AuthHttp.readJson(response);
  const user = AuthHttp.isRecord(payload) ? AuthHttp.parseUser(payload['user']) : undefined;
  return user ? { status: 'valid', user } : { status: 'unauthorized' };
}

/**
 * Checks the browser cookie session with an AbortController timeout, distinguishing
 * valid sessions, explicit unauthenticated responses, and offline/timeout failures.
 */
export function checkSessionWeb(
  basePath = '/api/auth',
  options?: Pick<AuthClientWebOptions, 'sessionTimeoutMs'>,
): Effect.Effect<SessionCheckResult> {
  const timeoutMs = options?.sessionTimeoutMs ?? SESSION_TIMEOUT_MS;
  return Effect.promise(async (): Promise<SessionCheckResult> => {
    try {
      const response = await fetchWithTimeout(
        `${basePath}/get-session`,
        { method: 'GET', credentials: 'include' },
        timeoutMs,
      );
      return await evaluateSessionResponse(response);
    } catch {
      return { status: 'offline' };
    }
  });
}

/**
 * Checks the native Bearer-token session with an AbortController timeout so cold
 * launch never hangs on poor cellular and offline boots can keep cached data.
 */
export function checkSessionNative(
  options: Pick<AuthClientNativeOptions, 'baseUrl' | 'getToken' | 'sessionTimeoutMs'>,
): Effect.Effect<SessionCheckResult> {
  const base = options.baseUrl.replace(/\/$/u, '');
  const timeoutMs = options.sessionTimeoutMs ?? SESSION_TIMEOUT_MS;
  return Effect.promise(async (): Promise<SessionCheckResult> => {
    try {
      const token = await options.getToken();
      if (!token || token.trim().length === 0) {
        return { status: 'unauthorized' };
      }
      const response = await fetchWithTimeout(
        `${base}/get-session`,
        {
          method: 'GET',
          headers: AuthHttp.bearerHeaders(token),
        },
        timeoutMs,
      );
      return await evaluateSessionResponse(response);
    } catch {
      return { status: 'offline' };
    }
  });
}

/**
 * Browser `AuthClient` Layer that talks to the same-origin BetterAuth routes
 * mounted under `/api/auth/*`. Uses native `fetch` with `credentials: 'include'`
 * so zero extra client SDK bundles are added to the first screen.
 */
export function AuthClientWeb(basePath = '/api/auth', options?: AuthClientWebOptions) {
  const credentialsInit: RequestInit = { credentials: 'include' };

  const submit = async (url: string, body: object, fallback: string): Promise<AuthResult> => {
    const outcome = await AuthHttp.postAuth(url, body, fallback, credentialsInit);
    if (!outcome.ok) {
      return outcome;
    }
    options?.onAuthChanged?.(outcome.user);
    return { ok: true, user: outcome.user };
  };

  return Layer.succeed(Auth.AuthClient)({
    getSession: () =>
      Effect.map(checkSessionWeb(basePath, options), (result) =>
        result.status === 'valid' ? Option.some(result.user) : Option.none(),
      ),
    signUp: (input: SignUpInput) =>
      Effect.promise(() => submit(`${basePath}/sign-up/email`, input, 'Could not create account.')),
    signIn: (input: SignInInput) =>
      Effect.promise(() => submit(`${basePath}/sign-in/email`, input, 'Could not sign in.')),
    isAppleAvailable: () =>
      Effect.promise(() => AuthHttp.fetchAppleWebEnabled(`${basePath}/providers`, credentialsInit)),
    signInWithApple: () =>
      Effect.promise(() =>
        AuthHttp.postAppleWebSignIn(`${basePath}/sign-in/social`, credentialsInit),
      ),
    signOut: () =>
      Effect.promise(async () => {
        try {
          await fetch(`${basePath}/sign-out`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            body: '{}',
          });
        } catch {
          // Ignore transport failure during sign-out; local session clears either way.
        }
        options?.onAuthChanged?.(null);
      }),
    getHouseholdInfo: () =>
      Effect.promise(() => AuthHttp.fetchHouseholdInfo(`${basePath}/household`, credentialsInit)),
    joinHousehold: (inviteCode: string) =>
      Effect.promise(() =>
        AuthHttp.postJoinHousehold(`${basePath}/household/join`, inviteCode, credentialsInit),
      ),
  });
}

/**
 * Native `AuthClient` Layer that authenticates against BetterAuth using
 * Bearer tokens stored through the host's secure token adapter.
 */
export function AuthClientNative(options: AuthClientNativeOptions) {
  const base = options.baseUrl.replace(/\/$/u, '');

  const submit = async (url: string, body: object, fallback: string): Promise<AuthResult> => {
    const existingToken = await options.getToken();
    const outcome = await AuthHttp.postAuth(url, body, fallback, {
      headers: AuthHttp.bearerHeaders(existingToken),
    });
    if (!outcome.ok) {
      return outcome;
    }
    if (outcome.token) {
      await options.setToken(outcome.token);
    }
    options.onAuthChanged?.(outcome.user, outcome.token);
    return { ok: true, user: outcome.user };
  };

  return Layer.succeed(Auth.AuthClient)({
    getSession: () =>
      Effect.map(checkSessionNative(options), (result) =>
        result.status === 'valid' ? Option.some(result.user) : Option.none(),
      ),
    signUp: (input: SignUpInput) =>
      Effect.promise(() => submit(`${base}/sign-up/email`, input, 'Could not create account.')),
    signIn: (input: SignInInput) =>
      Effect.promise(() => submit(`${base}/sign-in/email`, input, 'Could not sign in.')),
    isAppleAvailable: () =>
      Effect.promise(async () => {
        try {
          return (await options.isAppleAvailable?.()) ?? false;
        } catch {
          return false;
        }
      }),
    signInWithApple: () =>
      Effect.promise(async (): Promise<AuthResult> => {
        if (!options.requestAppleCredential) {
          return {
            ok: false,
            message: 'Sign in with Apple is not configured on this device.',
          };
        }
        let cred: AppleSignInCredential | null;
        try {
          cred = await options.requestAppleCredential();
        } catch {
          return { ok: false, message: 'Could not complete Sign in with Apple.' };
        }
        if (cred === null) {
          return { ok: false, cancelled: true, message: '' };
        }
        return submit(
          `${base}/sign-in/social`,
          AuthHttp.buildAppleIdTokenPayload(cred),
          'Could not sign in with Apple.',
        );
      }),
    signOut: () =>
      Effect.promise(async () => {
        try {
          const token = await options.getToken();
          if (token && token.trim().length > 0) {
            await fetch(`${base}/sign-out`, {
              method: 'POST',
              headers: { 'content-type': 'application/json', ...AuthHttp.bearerHeaders(token) },
              body: '{}',
            });
          }
        } catch {
          // Ignore transport failure during sign-out; local session clears either way.
        }
        await options.setToken(null);
        options.onAuthChanged?.(null, null);
      }),
    getHouseholdInfo: () =>
      Effect.promise(async () => {
        const token = await options.getToken();
        if (!token || token.trim().length === 0) {
          return Option.none();
        }
        return AuthHttp.fetchHouseholdInfo(`${base}/household`, {
          headers: AuthHttp.bearerHeaders(token),
        });
      }),
    joinHousehold: (inviteCode: string) =>
      Effect.promise(async () => {
        const token = await options.getToken();
        return AuthHttp.postJoinHousehold(`${base}/household/join`, inviteCode, {
          headers: AuthHttp.bearerHeaders(token),
        });
      }),
  });
}
