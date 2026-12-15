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

function authTestServer() {
  const authLayer = BetterAuth.AuthBetterAuth({
    databasePath: ':memory:',
    secret: BetterAuth.resolveAuthSecret(':memory:'),
    baseURL: 'http://127.0.0.1:4000',
    allowLocalhostOrigins: true,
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

function makeNativeClient(origin: string) {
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
  });
  return {
    layer,
    getToken: () => storedToken,
    changes,
  };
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
