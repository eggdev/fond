import { afterEach, describe, expect, test } from 'bun:test';

import type { HouseholdWorkerEnv } from '../src/household-do.ts';
import worker, { FondHouseholdSyncDO } from '../src/worker.ts';
import { FakeDurableObjectStorage } from './fake-do-storage.ts';

const origin = 'https://fond.sh';
const stores = new Map<string, FakeDurableObjectStorage>();
afterEach(() => {
  for (const storage of stores.values()) storage.close();
  stores.clear();
});

function deployment(vars: Record<string, string> = { ENVIRONMENT: 'production' }) {
  const selected: string[] = [];
  const env: HouseholdWorkerEnv = {
    ...vars,
    BUILD_COMMIT: 'test-sha',
    HOUSEHOLD_SYNC: {
      idFromName(name) {
        selected.push(name);
        return { name, toString: () => name };
      },
      get(id) {
        const storage = stores.get(id.toString()) ?? new FakeDurableObjectStorage();
        stores.set(id.toString(), storage);
        const object = new FondHouseholdSyncDO({ id, storage }, env);
        return { id, fetch: (input) => object.fetch(new Request(input)) };
      },
    },
    FOND_DATA: {
      async get(key) {
        const blob = new Blob(['{}']);
        return {
          key, size: blob.size, etag: 'test', body: blob.stream(),
          text: () => blob.text(), arrayBuffer: () => blob.arrayBuffer(),
          json: () => new Response(blob).json(),
        };
      },
    },
    ASSETS: { fetch: async () => new Response('app') },
  };
  const send = (path: string, init?: RequestInit) =>
    worker.fetch(new Request(origin + path, init), env);
  async function register(email = 'a@example.test') {
    const password = crypto.randomUUID();
    const result = await send('/api/auth/sign-up/email', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    expect(result.status).toBe(200);
    const cookie = result.headers.get('set-cookie')?.split(';')[0];
    if (!cookie) throw new Error('Missing session');
    const { user } = await result.json() as { user: { organizationId: string } };
    return { cookie, household: user.organizationId, email, password };
  }
  return { selected, send, register };
}

describe('production Worker household boundary', () => {
  test('a member can read protected data and reach only their own sync object', async () => {
    const { send, register, selected } = deployment();
    const { cookie, household } = await register();
    const headers = { cookie };
    for (const method of ['GET', 'HEAD']) {
      const media = await send('/media/motions/squat', { method, headers });
      expect(media.status).toBe(200);
      expect(media.headers.get('cache-control')).toBe('no-store');
    }
    expect((await send('/sync?householdId=' + household, { headers })).status).toBe(426);
    expect(selected.at(-1)).toBe(household);
    expect((await send('/sync', { headers: { cookie: cookie + 'x' } })).status).toBe(401);
    await send('/api/auth/sign-out', { method: 'POST', headers });
    expect((await send('/sync', { headers })).status).toBe(401);
  });

  test('absent sessions fail before storage or upgrade, including with no environment', async () => {
    for (const config of [{ ENVIRONMENT: 'production' }, {}]) {
      const { send, selected } = deployment(config);
      for (const path of ['/sync', '/sync/ws', '/api/workout/catalog', '/media/motions/squat']) {
        expect((await send(path)).status).toBe(401);
      }
      expect(selected).toEqual([]);
    }
  });

  test('production rejects development and internal overrides even with a valid session', async () => {
    const { send, register, selected } = deployment({ ENVIRONMENT: 'production', ALLOW_DEV_IDENTITY: 'true' });
    const { cookie } = await register();
    selected.length = 0;
    for (const name of ['x-dev-user-id', 'x-dev-organization-id', 'x-fond-user-id', 'x-fond-household-id']) {
      expect((await send('/sync', { headers: { cookie, [name]: 'other' } })).status).toBe(401);
    }
    expect((await send('/sync?devUserId=other', { headers: { cookie } })).status).toBe(401);
    expect((await send('/sync', { headers: { cookie: cookie + '; dev-user-id=other' } })).status).toBe(401);
    expect(selected).toEqual([]);
  });

  test('a member cannot select another account’s household', async () => {
    const { send, register, selected } = deployment();
    const a = await register();
    const b = await register('b@example.test');
    expect(a.household).not.toBe(b.household);
    const headers = { cookie: a.cookie };
    for (const path of ['/sync?householdId=', '/sync?organizationId=', '/sync/', '/api/households/']) {
      expect((await send(path + b.household, { headers })).status).toBe(403);
    }
    expect((await send('/sync', { headers: { ...headers, 'x-household-id': b.household } })).status).toBe(403);
    expect(selected).not.toContain(b.household);
  });
});

test('health is public and contains only deployment metadata', async () => {
  const { send, selected } = deployment();
  const health = await send('/health');
  expect(health.status).toBe(200);
  expect(await health.json()).toEqual({ ok: true, service: 'fond', sha: 'test-sha', environment: 'production' });
  expect(selected).toEqual([]);
});

test('www.fond.sh redirects permanently to canonical fond.sh preserving path and query', async () => {
  const env = {
    ENVIRONMENT: 'production',
    BUILD_COMMIT: 'test-sha',
    HOUSEHOLD_SYNC: {
      idFromName: () => {
        throw new Error('storage must not be touched on redirect');
      },
      get: () => {
        throw new Error('storage must not be touched on redirect');
      },
    },
    FOND_DATA: { get: async () => null },
    ASSETS: { fetch: async () => new Response('app') },
  } as unknown as HouseholdWorkerEnv;
  const res = await worker.fetch(new Request('https://www.fond.sh/workout?tab=today'), env);
  expect(res.status).toBe(301);
  expect(res.headers.get('location')).toBe('https://fond.sh/workout?tab=today');
});

test('only explicit local opt-in allows development identity', async () => {
  const { send, selected } = deployment({ ENVIRONMENT: 'development', ALLOW_DEV_IDENTITY: 'true' });
  expect((await send('/sync', { headers: { 'x-dev-organization-id': 'demo' } })).status).toBe(426);
  expect(selected).toEqual(['demo']);
});

test('expired or stale membership cannot authorize a socket', async () => {
  const { send, register } = deployment();
  const { cookie } = await register();
  const directory = stores.get('household-fond');
  if (!directory) throw new Error('No account directory');
  directory.sql.exec('UPDATE fond_auth_sessions SET expires_at = 0');
  expect((await send('/sync', { headers: { cookie } })).status).toBe(401);
  directory.sql.exec('UPDATE fond_auth_sessions SET expires_at = ?, organization_id = ?', Date.now() + 60_000, 'other');
  expect((await send('/sync', { headers: { cookie } })).status).toBe(401);
});

test('old automatic registration never grants access to the shared directory', async () => {
  const { send, register, selected } = deployment();
  const { email, password } = await register();
  const directory = stores.get('household-fond');
  if (!directory) throw new Error('No account directory');
  directory.sql.exec("UPDATE fond_auth_users SET organization_id = 'household-fond'");
  const login = await send('/api/auth/sign-in/email', { method: 'POST', body: JSON.stringify({ email, password }) });
  const cookie = login.headers.get('set-cookie')?.split(';')[0];
  if (!cookie) throw new Error('Missing session');
  const { user } = await login.json() as { user: { id: string; organizationId: string } };
  expect(user.organizationId).toBe(user.id);
  expect((await send('/sync?householdId=household-fond', { headers: { cookie } })).status).toBe(403);
  expect((await send('/sync', { headers: { cookie } })).status).toBe(426);
  expect(selected.at(-1)).toBe(user.id);
});

test('multi-profile bearer auth supports independent sessions, profile switching, and isolated sign-out', async () => {
  const { send, selected } = deployment();
  const signUpA = await send('/api/auth/sign-up/email', {
    method: 'POST',
    body: JSON.stringify({ name: 'Brendan', email: 'brendan@example.test', password: 'password-one-123' }),
  });
  expect(signUpA.status).toBe(200);
  const bodyA = (await signUpA.json()) as { user: { id: string; organizationId: string }; sessionToken: string };
  expect(bodyA.sessionToken.length).toBeGreaterThan(10);

  const signUpB = await send('/api/auth/sign-up/email', {
    method: 'POST',
    body: JSON.stringify({ name: 'Partner', email: 'partner@example.test', password: 'password-two-123' }),
  });
  expect(signUpB.status).toBe(200);
  const bodyB = (await signUpB.json()) as { user: { id: string; organizationId: string }; sessionToken: string };
  expect(bodyB.sessionToken.length).toBeGreaterThan(10);

  // Unauthenticated get-session reports authRequired: true in production.
  const anonSession = await send('/api/auth/get-session');
  expect(await anonSession.json()).toEqual({ session: null, user: null, authRequired: true });

  // Both profiles can authenticate /sync via Authorization: Bearer to their own household DO.
  expect((await send('/sync', { headers: { authorization: `Bearer ${bodyA.sessionToken}` } })).status).toBe(426);
  expect(selected.at(-1)).toBe(bodyA.user.organizationId);
  expect((await send('/sync', { headers: { authorization: `Bearer ${bodyB.sessionToken}` } })).status).toBe(426);
  expect(selected.at(-1)).toBe(bodyB.user.organizationId);

  // activate-session validates bearer token and sets browser session cookie for switching.
  const switched = await send('/api/auth/activate-session', {
    method: 'POST',
    headers: { authorization: `Bearer ${bodyA.sessionToken}` },
  });
  expect(switched.status).toBe(200);
  expect(switched.headers.get('set-cookie')).toContain('fond_session=');
  const switchedBody = (await switched.json()) as { user: { id: string } };
  expect(switchedBody.user.id).toBe(bodyA.user.id);

  // Signing out Profile A revokes ONLY Profile A; Profile B stays valid.
  const signOutA = await send('/api/auth/sign-out', {
    method: 'POST',
    headers: { authorization: `Bearer ${bodyA.sessionToken}` },
  });
  expect(signOutA.status).toBe(200);
  expect((await send('/sync', { headers: { authorization: `Bearer ${bodyA.sessionToken}` } })).status).toBe(401);
  expect((await send('/api/auth/activate-session', {
    method: 'POST',
    headers: { authorization: `Bearer ${bodyA.sessionToken}` },
  })).status).toBe(401);
  expect((await send('/sync', { headers: { authorization: `Bearer ${bodyB.sessionToken}` } })).status).toBe(426);
});
