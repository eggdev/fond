import * as ProfileStore from '@repo/identity/runtime/profile-store';
import type { AuthResult, AuthUser, SignInInput, SignUpInput } from '@repo/identity/types/auth';
import * as Auth from '@repo/identity/ui/auth';
import type { SessionCheckResult } from '@repo/identity/ui/auth';
import { Clock, Effect, Layer, Option } from 'effect';

function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readString(record: globalThis.Record<string, unknown>, key: string): string | undefined {
  const field = record[key];
  return typeof field === 'string' ? field : undefined;
}

function parseUser(value: unknown): AuthUser | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const id = readString(value, 'id');
  const email = readString(value, 'email');
  if (!id || !email) {
    return undefined;
  }
  return {
    id,
    name: readString(value, 'name') ?? email,
    email,
    organizationId: readString(value, 'organizationId') ?? id,
  };
}

function parseErrorMessage(payload: unknown, fallback: string): string {
  if (isRecord(payload)) {
    const message = readString(payload, 'message') ?? readString(payload, 'error');
    if (message && message.length > 0) {
      return message;
    }
  }
  return fallback;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function extractToken(response: Response, payload: unknown): string | null {
  if (isRecord(payload)) {
    const sessionToken = readString(payload, 'sessionToken');
    if (sessionToken && sessionToken.length > 0) {
      return sessionToken;
    }
  }
  const headerToken = response.headers.get('set-auth-token')?.trim();
  if (headerToken && headerToken.length > 0) {
    return headerToken;
  }
  return null;
}

async function postAuth(
  url: string,
  body: object,
  fallback: string,
  nowMs: number,
  options?: { readonly notifyOnChange?: boolean },
): Promise<AuthResult> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const payload = await readJson(response);
    if (!response.ok) {
      return { ok: false, message: parseErrorMessage(payload, fallback) };
    }
    const user = isRecord(payload) ? parseUser(payload['user']) : undefined;
    if (!user) {
      return { ok: false, message: fallback };
    }
    const token = extractToken(response, payload);
    const previousUserId = ProfileStore.getActiveProfileUserId();
    ProfileStore.saveAuthenticatedProfile(user, token, nowMs);
    if (options?.notifyOnChange === true && previousUserId !== user.id) {
      ProfileStore.notifySessionReset();
    }
    return { ok: true, user };
  } catch {
    return { ok: false, message: 'Could not reach the authentication server.' };
  }
}

export type AuthClientWebOptions = {
  /** Default auth requirement when the server cannot be reached (true in production). */
  readonly defaultAuthRequired?: boolean;
  /** True on native where WebSocket auth headers require a sync restart after auth changes. */
  readonly restartOnAuthChange?: boolean;
};

/**
 * Browser/Native `AuthClient` Layer that talks to `/api/auth/*` using cookies
 * and/or per-profile bearer tokens for multi-profile switching on shared devices.
 */
export function AuthClientWeb(basePath = '/api/auth', options?: AuthClientWebOptions) {
  const defaultAuthRequired = options?.defaultAuthRequired === true;
  const restartOnAuthChange = options?.restartOnAuthChange === true;

  const fetchSessionState = async (nowMs: number): Promise<SessionCheckResult> => {
    try {
      const response = await fetch(`${basePath}/get-session`, {
        method: 'GET',
        credentials: 'include',
        headers: ProfileStore.getActiveAuthHeaders(),
      });
      if (!response.ok) {
        return { user: Option.none(), authRequired: defaultAuthRequired };
      }
      const payload = await readJson(response);
      const authRequired =
        isRecord(payload) && typeof payload['authRequired'] === 'boolean'
          ? payload['authRequired']
          : defaultAuthRequired;
      const user = isRecord(payload) ? parseUser(payload['user']) : undefined;
      if (user) {
        ProfileStore.saveAuthenticatedProfile(user, ProfileStore.getActiveSessionToken(), nowMs);
        return { user: Option.some(user), authRequired };
      }
      return { user: Option.none(), authRequired };
    } catch {
      return { user: Option.none(), authRequired: defaultAuthRequired };
    }
  };

  return Layer.succeed(Auth.AuthClient)({
    getSession: () =>
      Effect.gen(function* () {
        const nowMs = yield* Clock.currentTimeMillis;
        const result = yield* Effect.promise(() => fetchSessionState(nowMs));
        return result.user;
      }),

    getSessionState: () =>
      Effect.gen(function* () {
        const nowMs = yield* Clock.currentTimeMillis;
        return yield* Effect.promise(() => fetchSessionState(nowMs));
      }),

    signUp: (input: SignUpInput) =>
      Effect.gen(function* () {
        const nowMs = yield* Clock.currentTimeMillis;
        return yield* Effect.promise(() =>
          postAuth(`${basePath}/sign-up/email`, input, 'Could not create account.', nowMs, {
            notifyOnChange: restartOnAuthChange,
          }),
        );
      }),

    signIn: (input: SignInInput) =>
      Effect.gen(function* () {
        const nowMs = yield* Clock.currentTimeMillis;
        return yield* Effect.promise(() =>
          postAuth(`${basePath}/sign-in/email`, input, 'Could not sign in.', nowMs, {
            notifyOnChange: restartOnAuthChange,
          }),
        );
      }),

    signOut: () =>
      Effect.promise(async () => {
        const activeUserId = ProfileStore.getActiveProfileUserId();
        const headers: globalThis.Record<string, string> = {
          'content-type': 'application/json',
          ...ProfileStore.getActiveAuthHeaders(),
        };
        try {
          await fetch(`${basePath}/sign-out`, {
            method: 'POST',
            credentials: 'include',
            headers,
            body: '{}',
          });
        } catch {
          // Ignore transport failure during sign-out; local session clears either way.
        }
        if (activeUserId) {
          ProfileStore.removeStoredProfile(activeUserId);
        } else {
          ProfileStore.clearActiveProfile();
        }
        if (restartOnAuthChange) {
          ProfileStore.notifySessionReset();
        }
      }),

    listProfiles: () => Effect.sync(() => ProfileStore.listSavedProfiles()),

    switchProfile: (userId: string) =>
      Effect.gen(function* () {
        const nowMs = yield* Clock.currentTimeMillis;
        return yield* Effect.promise(async (): Promise<AuthResult> => {
          const token = ProfileStore.getProfileSessionToken(userId);
          if (!token) {
            return {
              ok: false,
              message: 'This profile needs to sign in again on this device.',
            };
          }
          try {
            const response = await fetch(`${basePath}/activate-session`, {
              method: 'POST',
              credentials: 'include',
              headers: {
                'content-type': 'application/json',
                authorization: `Bearer ${token}`,
              },
              body: '{}',
            });
            const payload = await readJson(response);
            if (!response.ok) {
              if (response.status === 401) {
                ProfileStore.removeStoredProfile(userId);
              }
              return {
                ok: false,
                message: parseErrorMessage(
                  payload,
                  'That profile session expired. Sign in again to switch.',
                ),
              };
            }
            const user = isRecord(payload) ? parseUser(payload['user']) : undefined;
            if (!user) {
              return { ok: false, message: 'Could not switch profile.' };
            }
            ProfileStore.saveAuthenticatedProfile(user, token, nowMs);
            ProfileStore.notifySessionReset();
            return { ok: true, user };
          } catch {
            return { ok: false, message: 'Could not reach the authentication server.' };
          }
        });
      }),

    removeProfile: (userId: string) =>
      Effect.promise(async () => {
        const activeUserId = ProfileStore.getActiveProfileUserId();
        const token = ProfileStore.getProfileSessionToken(userId);
        if (token) {
          try {
            await fetch(`${basePath}/sign-out`, {
              method: 'POST',
              credentials: 'include',
              headers: {
                'content-type': 'application/json',
                authorization: `Bearer ${token}`,
              },
              body: '{}',
            });
          } catch {
            // Remove locally even when offline.
          }
        }
        ProfileStore.removeStoredProfile(userId);
        if (activeUserId === userId) {
          ProfileStore.notifySessionReset();
        }
      }),

    restartSync: () =>
      Effect.sync(() => {
        ProfileStore.notifySessionReset();
      }),
  });
}
