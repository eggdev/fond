import type {
  AuthResult,
  AuthUser,
  HouseholdInfo,
  HouseholdMember,
  JoinHouseholdResult,
  SignInInput,
  SignUpInput,
} from '@repo/identity/types/auth';
import * as Auth from '@repo/identity/ui/auth';
import { Effect, Layer, Option } from 'effect';

export type AuthClientWebOptions = {
  readonly onAuthChanged?: (user: AuthUser | null) => void;
};

export type AuthClientNativeOptions = {
  readonly baseUrl: string;
  readonly getToken: () => Promise<string | null>;
  readonly setToken: (token: string | null) => Promise<void>;
  readonly onAuthChanged?: (user: AuthUser | null, token: string | null) => void;
};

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

function parseHouseholdMember(value: unknown): HouseholdMember | undefined {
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
  };
}

function parseHouseholdInfo(value: unknown): HouseholdInfo | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const organizationId = readString(value, 'organizationId');
  const inviteCode = readString(value, 'inviteCode');
  const rawMembers = value['members'];
  if (!organizationId || !inviteCode || !globalThis.Array.isArray(rawMembers)) {
    return undefined;
  }
  const members: HouseholdMember[] = [];
  for (const item of rawMembers) {
    const member = parseHouseholdMember(item);
    if (member) {
      members.push(member);
    }
  }
  return { organizationId, inviteCode, members };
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

function extractAuthToken(response: Response, payload: unknown): string | null {
  const headerToken = response.headers.get('set-auth-token')?.trim();
  if (headerToken) {
    return headerToken;
  }
  const bodyToken = isRecord(payload) ? readString(payload, 'token')?.trim() : undefined;
  return bodyToken && bodyToken.length > 0 ? bodyToken : null;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

type PostAuthOutcome =
  | { readonly ok: true; readonly user: AuthUser; readonly token: string | null }
  | { readonly ok: false; readonly message: string };

async function postAuth(
  url: string,
  body: object,
  fallback: string,
  init: RequestInit,
): Promise<PostAuthOutcome> {
  try {
    const response = await fetch(url, {
      ...init,
      method: 'POST',
      headers: { 'content-type': 'application/json', ...init.headers },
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
    return { ok: true, user, token: extractAuthToken(response, payload) };
  } catch {
    return { ok: false, message: 'Could not reach the authentication server.' };
  }
}

async function fetchHouseholdInfo(
  url: string,
  init: RequestInit,
): Promise<Option.Option<HouseholdInfo>> {
  try {
    const response = await fetch(url, { ...init, method: 'GET' });
    if (!response.ok) {
      return Option.none();
    }
    const info = parseHouseholdInfo(await readJson(response));
    return info ? Option.some(info) : Option.none();
  } catch {
    return Option.none();
  }
}

async function postJoinHousehold(
  url: string,
  inviteCode: string,
  init: RequestInit,
): Promise<JoinHouseholdResult> {
  try {
    const response = await fetch(url, {
      ...init,
      method: 'POST',
      headers: { 'content-type': 'application/json', ...init.headers },
      body: JSON.stringify({ inviteCode }),
    });
    const payload = await readJson(response);
    if (!response.ok) {
      return {
        ok: false,
        message: parseErrorMessage(
          payload,
          'Could not join household. Check the invite code and try again.',
        ),
      };
    }
    const organizationId = isRecord(payload) ? readString(payload, 'organizationId') : undefined;
    if (!organizationId) {
      return {
        ok: false,
        message: 'Could not join household. Check the invite code and try again.',
      };
    }
    return { ok: true, organizationId };
  } catch {
    return { ok: false, message: 'Could not reach the authentication server.' };
  }
}

function bearerHeaders(token: string | null): globalThis.Record<string, string> {
  const trimmed = token?.trim() ?? '';
  return trimmed.length > 0 ? { authorization: `Bearer ${trimmed}` } : {};
}

/**
 * Browser `AuthClient` Layer that talks to the same-origin BetterAuth routes
 * mounted under `/api/auth/*`. Uses native `fetch` with `credentials: 'include'`
 * so zero extra client SDK bundles are added to the first screen.
 */
export function AuthClientWeb(basePath = '/api/auth', options?: AuthClientWebOptions) {
  const credentialsInit: RequestInit = { credentials: 'include' };

  const submit = async (url: string, body: object, fallback: string): Promise<AuthResult> => {
    const outcome = await postAuth(url, body, fallback, credentialsInit);
    if (!outcome.ok) {
      return outcome;
    }
    options?.onAuthChanged?.(outcome.user);
    return { ok: true, user: outcome.user };
  };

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
      Effect.promise(() => submit(`${basePath}/sign-up/email`, input, 'Could not create account.')),
    signIn: (input: SignInInput) =>
      Effect.promise(() => submit(`${basePath}/sign-in/email`, input, 'Could not sign in.')),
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
      Effect.promise(() => fetchHouseholdInfo(`${basePath}/household`, credentialsInit)),
    joinHousehold: (inviteCode: string) =>
      Effect.promise(() =>
        postJoinHousehold(`${basePath}/household/join`, inviteCode, credentialsInit),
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
    const outcome = await postAuth(url, body, fallback, {
      headers: bearerHeaders(existingToken),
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
      Effect.promise(async (): Promise<Option.Option<AuthUser>> => {
        try {
          const token = await options.getToken();
          if (!token || token.trim().length === 0) {
            return Option.none();
          }
          const response = await fetch(`${base}/get-session`, {
            method: 'GET',
            headers: bearerHeaders(token),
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
      Effect.promise(() => submit(`${base}/sign-up/email`, input, 'Could not create account.')),
    signIn: (input: SignInInput) =>
      Effect.promise(() => submit(`${base}/sign-in/email`, input, 'Could not sign in.')),
    signOut: () =>
      Effect.promise(async () => {
        try {
          const token = await options.getToken();
          if (token && token.trim().length > 0) {
            await fetch(`${base}/sign-out`, {
              method: 'POST',
              headers: { 'content-type': 'application/json', ...bearerHeaders(token) },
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
        return fetchHouseholdInfo(`${base}/household`, { headers: bearerHeaders(token) });
      }),
    joinHousehold: (inviteCode: string) =>
      Effect.promise(async () => {
        const token = await options.getToken();
        return postJoinHousehold(`${base}/household/join`, inviteCode, {
          headers: bearerHeaders(token),
        });
      }),
  });
}
