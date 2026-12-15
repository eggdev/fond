import type {
  AppleSignInCredential,
  AuthResult,
  AuthUser,
  HouseholdInfo,
  HouseholdMember,
  JoinHouseholdResult,
} from '@repo/identity/types/auth';
import { Option } from 'effect';

export function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function readString(
  record: globalThis.Record<string, unknown>,
  key: string,
): string | undefined {
  const field = record[key];
  return typeof field === 'string' ? field : undefined;
}

export function parseUser(value: unknown): AuthUser | undefined {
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

export function parseErrorMessage(payload: unknown, fallback: string): string {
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

export async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export type PostAuthOutcome =
  | { readonly ok: true; readonly user: AuthUser; readonly token: string | null }
  | { readonly ok: false; readonly message: string };

export async function postAuth(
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

export async function fetchHouseholdInfo(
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

export async function postJoinHousehold(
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

export function bearerHeaders(token: string | null): globalThis.Record<string, string> {
  const trimmed = token?.trim() ?? '';
  return trimmed.length > 0 ? { authorization: `Bearer ${trimmed}` } : {};
}

export async function fetchAppleWebEnabled(url: string, init: RequestInit): Promise<boolean> {
  try {
    const response = await fetch(url, { ...init, method: 'GET' });
    if (!response.ok) {
      return false;
    }
    const payload = await readJson(response);
    return isRecord(payload) && payload['appleWeb'] === true;
  } catch {
    return false;
  }
}

function navigateBrowser(url: string): void {
  const loc: unknown = Reflect.get(globalThis, 'location');
  if (isRecord(loc)) {
    const assign: unknown = loc['assign'];
    if (typeof assign === 'function') {
      Reflect.apply(assign, loc, [url]);
    }
  }
}

export async function postAppleWebSignIn(url: string, init: RequestInit): Promise<AuthResult> {
  try {
    const response = await fetch(url, {
      ...init,
      method: 'POST',
      headers: { 'content-type': 'application/json', ...init.headers },
      body: JSON.stringify({
        provider: 'apple',
        callbackURL: '/pantry',
        disableRedirect: true,
      }),
    });
    const payload = await readJson(response);
    if (!response.ok) {
      return {
        ok: false,
        message: parseErrorMessage(payload, 'Could not start Sign in with Apple.'),
      };
    }
    const redirectUrl = isRecord(payload) ? readString(payload, 'url') : undefined;
    if (redirectUrl) {
      navigateBrowser(redirectUrl);
      return { ok: false, cancelled: true, message: '' };
    }
    return { ok: false, message: 'Could not start Sign in with Apple.' };
  } catch {
    return { ok: false, message: 'Could not reach the authentication server.' };
  }
}

export function buildAppleIdTokenPayload(cred: AppleSignInCredential): object {
  const firstName = cred.firstName?.trim() || undefined;
  const lastName = cred.lastName?.trim() || undefined;
  const email = cred.email?.trim() || undefined;
  const hasName = Boolean(firstName || lastName);
  const hasUser = hasName || Boolean(email);
  return {
    provider: 'apple',
    idToken: {
      token: cred.idToken,
      ...(cred.nonce ? { nonce: cred.nonce } : {}),
      ...(hasUser
        ? {
            user: {
              ...(hasName
                ? {
                    name: {
                      ...(firstName ? { firstName } : {}),
                      ...(lastName ? { lastName } : {}),
                    },
                  }
                : {}),
              ...(email ? { email } : {}),
            },
          }
        : {}),
    },
  };
}
