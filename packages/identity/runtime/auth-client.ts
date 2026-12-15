import type { AuthResult, AuthUser, SignInInput, SignUpInput } from '@repo/identity/types/auth';
import * as Auth from '@repo/identity/ui/auth';
import { Effect, Layer, Option } from 'effect';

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

async function postAuth(url: string, body: object, fallback: string): Promise<AuthResult> {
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
    return { ok: true, user };
  } catch {
    return { ok: false, message: 'Could not reach the authentication server.' };
  }
}

/**
 * Browser `AuthClient` Layer that talks to the same-origin BetterAuth routes
 * mounted under `/api/auth/*`. Uses native `fetch` with `credentials: 'include'`
 * so zero extra client SDK bundles are added to the first screen.
 */
export function AuthClientWeb(basePath = '/api/auth') {
  return Layer.succeed(Auth.AuthClient)({
    getSession: () =>
      Effect.promise(async (): Promise<Option.Option<AuthUser>> => {
        try {
          const response = await fetch(`${basePath}/get-session`, {
            method: 'GET',
            credentials: 'include',
          });
          if (!response.ok) {
            return Option.none();
          }
          const payload = await readJson(response);
          const user = isRecord(payload) ? parseUser(payload['user']) : undefined;
          return user ? Option.some(user) : Option.none();
        } catch {
          return Option.none();
        }
      }),
    signUp: (input: SignUpInput) =>
      Effect.promise(() =>
        postAuth(`${basePath}/sign-up/email`, input, 'Could not create account.'),
      ),
    signIn: (input: SignInInput) =>
      Effect.promise(() => postAuth(`${basePath}/sign-in/email`, input, 'Could not sign in.')),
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
      }),
  });
}
