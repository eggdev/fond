import { expect, test } from 'bun:test';

import { BunHttpServer } from '@effect/platform-bun';
import * as AuthClient from '@repo/identity/runtime/auth-client';
import * as BetterAuth from '@repo/identity/runtime/better-auth.server';
import * as UiAuth from '@repo/identity/ui/auth';
import * as Webhook from '@repo/notes/testing/webhook';
import * as RuntimeDatabase from '@repo/sync/runtime/database.server';
import * as TypesSessionEnded from '@repo/sync/types/session-ended';
import { Effect, Layer, Option } from 'effect';
import { HttpServer } from 'effect/http';

import { api } from '@/server';

function authTestServer(apple?: BetterAuth.AuthConfig['apple']) {
  const authLayer = BetterAuth.AuthBetterAuth({
    databasePath: ':memory:',
    secret: BetterAuth.resolveAuthSecret(':memory:'),
    baseURL: 'http://127.0.0.1:4000',
    allowLocalhostOrigins: true,
    ...(apple ? { apple } : {}),
  });
  const actors = BetterAuth.ActorsBetterAuth(() =>
    Effect.die(new TypesSessionEnded.SessionEnded({ code: TypesSessionEnded.sessionEndedCode })),
  ).pipe(Layer.provideMerge(authLayer));

  return api(RuntimeDatabase.DatabaseSqlite()).pipe(
    Layer.provide(actors),
    Layer.provide(Webhook.WebhookSignatureTest),
    Layer.provideMerge(BunHttpServer.layerTest),
  );
}

function makeNativeClient(
  origin: string,
  extra?: Pick<AuthClient.AuthClientNativeOptions, 'isAppleAvailable' | 'requestAppleCredential'>,
) {
  let storedToken: string | null = null;
  const changes: { email: string | null; token: string | null }[] = [];
  const layer = AuthClient.AuthClientNative({
    baseUrl: `${origin}/api/auth`,
    getToken: () => Promise.resolve(storedToken),
    setToken: (next) => {
      storedToken = next;
      return Promise.resolve();
    },
    onAuthChanged: (user, token) => {
      changes.push({ email: user?.email ?? null, token });
    },
    ...extra,
  });
  return {
    layer,
    getToken: () => storedToken,
    changes,
  };
}

function makeFakeAppleJwt(sub: string, email: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      iss: 'https://appleid.apple.com',
      aud: 'dev.eggdev.fond',
      sub,
      email,
      email_verified: true,
    }),
  ).toString('base64url');
  return `${header}.${payload}.test-signature`;
}

test('household routes and fond seed require sign-in, and AuthClientNative completes Bearer sign-up and household join', async () => {
  await Effect.runPromise(
    HttpServer.addressFormattedWith((origin) =>
      Effect.gen(function* () {
        const unauthHousehold = yield* Effect.promise(() => fetch(`${origin}/api/auth/household`));
        expect(unauthHousehold.status).toBe(401);

        const unauthJoin = yield* Effect.promise(() =>
          fetch(`${origin}/api/auth/household/join`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ inviteCode: 'FOND-ABCDEF' }),
          }),
        );
        expect(unauthJoin.status).toBe(401);

        const unauthSeed = yield* Effect.promise(() =>
          fetch(`${origin}/api/fond/seed`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ spaceId: 'general' }),
          }),
        );
        expect(unauthSeed.status).toBe(401);

        const userA = makeNativeClient(origin);
        const signedUpA = yield* Effect.gen(function* () {
          const client = yield* UiAuth.AuthClient;
          const result = yield* client.signUp({
            name: 'Alex',
            email: 'alex-api@example.com',
            password: 'correct-horse-battery-staple',
          });
          expect(result.ok).toBe(true);
          const session = yield* client.getSession();
          expect(Option.isSome(session)).toBe(true);
          const info = yield* client.getHouseholdInfo();
          expect(Option.isSome(info)).toBe(true);
          return Option.getOrThrow(info);
        }).pipe(Effect.provide(userA.layer));

        expect(userA.getToken()).toBeTruthy();
        expect(signedUpA.inviteCode).toMatch(/^FOND-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/u);
        expect(signedUpA.members).toHaveLength(1);

        const authedSeed = yield* Effect.promise(() =>
          fetch(`${origin}/api/fond/seed`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${userA.getToken() ?? ''}`,
            },
            body: JSON.stringify({ spaceId: 'general' }),
          }),
        );
        expect(authedSeed.status).toBe(200);

        const userB = makeNativeClient(origin);
        const sharedInfo = yield* Effect.gen(function* () {
          const client = yield* UiAuth.AuthClient;
          const signUp = yield* client.signUp({
            name: 'Sam',
            email: 'sam-api@example.com',
            password: 'another-strong-password-123',
          });
          expect(signUp.ok).toBe(true);

          const badJoin = yield* client.joinHousehold('FOND-WRONG9');
          expect(badJoin.ok).toBe(false);

          const joined = yield* client.joinHousehold(signedUpA.inviteCode);
          expect(joined).toEqual({ ok: true, organizationId: signedUpA.organizationId });

          const info = yield* client.getHouseholdInfo();
          expect(Option.isSome(info)).toBe(true);
          return Option.getOrThrow(info);
        }).pipe(Effect.provide(userB.layer));

        expect(sharedInfo.organizationId).toBe(signedUpA.organizationId);
        expect(sharedInfo.inviteCode).toBe(signedUpA.inviteCode);
        expect(sharedInfo.members.map((m) => m.email)).toEqual([
          'alex-api@example.com',
          'sam-api@example.com',
        ]);

        yield* Effect.gen(function* () {
          const client = yield* UiAuth.AuthClient;
          yield* client.signOut();
          const afterSignOut = yield* client.getSession();
          expect(Option.isNone(afterSignOut)).toBe(true);
        }).pipe(Effect.provide(userB.layer));

        expect(userB.getToken()).toBeNull();
      }),
    ).pipe(Effect.provide(authTestServer())),
  );
});

test('GET /api/auth/providers reports appleNative and appleWeb flags without authentication', async () => {
  await Effect.runPromise(
    HttpServer.addressFormattedWith((origin) =>
      Effect.gen(function* () {
        const res = yield* Effect.promise(() => fetch(`${origin}/api/auth/providers`));
        expect(res.status).toBe(200);
        expect(yield* Effect.promise(() => res.json())).toEqual({
          appleNative: true,
          appleWeb: false,
        });
      }),
    ).pipe(Effect.provide(authTestServer())),
  );

  await Effect.runPromise(
    HttpServer.addressFormattedWith((origin) =>
      Effect.gen(function* () {
        const res = yield* Effect.promise(() => fetch(`${origin}/api/auth/providers`));
        expect(res.status).toBe(200);
        expect(yield* Effect.promise(() => res.json())).toEqual({
          appleNative: true,
          appleWeb: true,
        });
      }),
    ).pipe(
      Effect.provide(
        authTestServer({
          clientId: 'dev.eggdev.fond.web',
          clientSecret: 'test-apple-client-secret',
        }),
      ),
    ),
  );
});

test('AuthClientNative completes Sign in with Apple idToken flow and handles user cancellation', async () => {
  await Effect.runPromise(
    HttpServer.addressFormattedWith((origin) =>
      Effect.gen(function* () {
        const appleToken = makeFakeAppleJwt('apple-native-1', 'apple-user@example.com');
        const native = makeNativeClient(origin, {
          isAppleAvailable: () => Promise.resolve(true),
          requestAppleCredential: () =>
            Promise.resolve({
              idToken: appleToken,
              firstName: 'Grace',
              lastName: 'Hopper',
              email: 'apple-user@example.com',
            }),
        });

        const signedIn = yield* Effect.gen(function* () {
          const client = yield* UiAuth.AuthClient;
          expect(yield* client.isAppleAvailable()).toBe(true);
          const result = yield* client.signInWithApple();
          expect(result.ok).toBe(true);
          if (!result.ok) {
            return null;
          }
          expect(result.user.name).toBe('Grace Hopper');
          expect(result.user.email).toBe('apple-user@example.com');
          expect(result.user.organizationId.length).toBeGreaterThan(0);
          return Option.getOrThrow(yield* client.getSession());
        }).pipe(Effect.provide(native.layer));

        expect(native.getToken()).toBeTruthy();
        expect(signedIn?.email).toBe('apple-user@example.com');

        const cancelled = makeNativeClient(origin, {
          isAppleAvailable: () => Promise.resolve(true),
          requestAppleCredential: () => Promise.resolve(null),
        });
        const cancelResult = yield* UiAuth.AuthClient.use((client) =>
          client.signInWithApple(),
        ).pipe(Effect.provide(cancelled.layer));
        expect(cancelResult).toEqual({ ok: false, cancelled: true, message: '' });
      }),
    ).pipe(
      Effect.provide(
        authTestServer({
          verifyIdToken: () => Promise.resolve(true),
        }),
      ),
    ),
  );
});

test('API sets security headers, enforces Origin/JSON on household join, and rate-limits join attempts', async () => {
  expect(BetterAuth.productionAppleBundleIds).toEqual(['dev.eggdev.fond']);
  await Effect.runPromise(
    HttpServer.addressFormattedWith((origin) =>
      Effect.gen(function* () {
        const providersRes = yield* Effect.promise(() => fetch(`${origin}/api/auth/providers`));
        expect(providersRes.headers.get('x-content-type-options')).toBe('nosniff');
        expect(providersRes.headers.get('x-frame-options')).toBe('DENY');
        expect(providersRes.headers.get('referrer-policy')).toBe('no-referrer');
        expect(providersRes.headers.get('cache-control')).toBe('no-store');

        const user = makeNativeClient(origin);
        yield* UiAuth.AuthClient.use((client) =>
          client.signUp({
            name: 'Rate Tester',
            email: 'rate-limit@example.com',
            password: 'correct-horse-battery-staple',
          }),
        ).pipe(Effect.provide(user.layer));
        const token = user.getToken() ?? '';

        const badOrigin = yield* Effect.promise(() =>
          fetch(`${origin}/api/auth/household/join`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              origin: 'https://evil.example',
              authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ inviteCode: 'FOND-ABCDEF' }),
          }),
        );
        expect(badOrigin.status).toBe(403);

        const badContentType = yield* Effect.promise(() =>
          fetch(`${origin}/api/auth/household/join`, {
            method: 'POST',
            headers: {
              'content-type': 'text/plain',
              authorization: `Bearer ${token}`,
            },
            body: 'inviteCode=FOND-ABCDEF',
          }),
        );
        expect(badContentType.status).toBe(415);

        const statuses: number[] = [];
        for (let attempt = 0; attempt < 11; attempt += 1) {
          const res = yield* Effect.promise(() =>
            fetch(`${origin}/api/auth/household/join`, {
              method: 'POST',
              headers: {
                'content-type': 'application/json',
                authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({ inviteCode: 'FOND-WRONG9' }),
            }),
          );
          statuses.push(res.status);
        }
        expect(statuses.slice(0, 10).every((code) => code === 400)).toBe(true);
        expect(statuses[10]).toBe(429);
      }),
    ).pipe(Effect.provide(authTestServer())),
  );
});
