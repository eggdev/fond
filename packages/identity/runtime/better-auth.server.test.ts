import { describe, expect, it } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as BetterAuth from '@repo/identity/runtime/better-auth.server';
import { Actors } from '@repo/identity/service/actors';
import { Auth } from '@repo/identity/service/auth';
import { Data, Effect, Exit, Layer, Option } from 'effect';

class NoSession extends Data.TaggedError('NoSession') {}

const testOrigin = 'http://localhost:4000';

function cookieHeader(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((entry) => entry.split(';')[0] ?? '')
    .filter((entry) => entry.length > 0)
    .join('; ');
}

function makeAuthLayer(databasePath = ':memory:') {
  return BetterAuth.AuthBetterAuth({
    databasePath,
    secret: BetterAuth.resolveAuthSecret(databasePath),
    baseURL: testOrigin,
  });
}

describe('AuthBetterAuth', () => {
  it('signs up, resolves a session actor with organizationId, signs out, and signs back in', async () => {
    const authLayer = makeAuthLayer();

    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const auth = yield* Auth;

        const signUpResponse = yield* auth.handleRequest(
          new Request(`${testOrigin}/api/auth/sign-up/email`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              origin: testOrigin,
            },
            body: JSON.stringify({
              name: 'Ada Lovelace',
              email: 'ada@example.com',
              password: 'correct-horse-battery-staple',
            }),
          }),
        );
        expect(signUpResponse.status).toBe(200);
        const signUpCookie = cookieHeader(signUpResponse);
        expect(signUpCookie).toContain('better-auth.session_token=');

        const actorAfterSignUp = yield* auth.sessionFromHeaders({ cookie: signUpCookie });
        expect(Option.isSome(actorAfterSignUp)).toBe(true);
        const firstActor = Option.getOrThrow(actorAfterSignUp);
        expect(firstActor.userId.length).toBeGreaterThan(0);
        expect(firstActor.organizationId.length).toBeGreaterThan(0);

        const signOutResponse = yield* auth.handleRequest(
          new Request(`${testOrigin}/api/auth/sign-out`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              origin: testOrigin,
              cookie: signUpCookie,
            },
            body: '{}',
          }),
        );
        expect(signOutResponse.status).toBe(200);

        const actorAfterSignOut = yield* auth.sessionFromHeaders({ cookie: signUpCookie });
        expect(Option.isNone(actorAfterSignOut)).toBe(true);

        const signInResponse = yield* auth.handleRequest(
          new Request(`${testOrigin}/api/auth/sign-in/email`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              origin: testOrigin,
            },
            body: JSON.stringify({
              email: 'ada@example.com',
              password: 'correct-horse-battery-staple',
            }),
          }),
        );
        expect(signInResponse.status).toBe(200);
        const signInCookie = cookieHeader(signInResponse);
        const actorAfterSignIn = yield* auth.sessionFromHeaders({ cookie: signInCookie });
        expect(Option.isSome(actorAfterSignIn)).toBe(true);
        expect(Option.getOrThrow(actorAfterSignIn)).toEqual(firstActor);

        return firstActor;
      }).pipe(Effect.provide(authLayer)),
    );

    expect(result.userId).toBeTruthy();
  });

  it('ActorsBetterAuth rejects unauthenticated requests and ignores dev headers', async () => {
    const authLayer = makeAuthLayer();
    const actorsLayer = BetterAuth.ActorsBetterAuth(() => Effect.die(new NoSession())).pipe(
      Layer.provideMerge(authLayer),
    );

    await Effect.runPromise(
      Effect.gen(function* () {
        const auth = yield* Auth;
        const actors = yield* Actors;

        const anonymousExit = yield* Effect.exit(
          actors.fromHeaders({
            'x-dev-user-id': 'spoofed-user',
            'x-dev-organization-id': 'spoofed-org',
          }),
        );
        expect(Exit.isFailure(anonymousExit)).toBe(true);

        const signUpResponse = yield* auth.handleRequest(
          new Request(`${testOrigin}/api/auth/sign-up/email`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              origin: testOrigin,
            },
            body: JSON.stringify({
              name: 'Grace Hopper',
              email: 'grace@example.com',
              password: 'another-strong-password-123',
            }),
          }),
        );
        const sessionCookie = cookieHeader(signUpResponse);
        const resolved = yield* actors.fromHeaders({
          cookie: sessionCookie,
          'x-dev-user-id': 'spoofed-user',
        });
        expect(resolved.userId).not.toBe('spoofed-user');
        expect(resolved.organizationId.length).toBeGreaterThan(0);
      }).pipe(Effect.provide(actorsLayer)),
    );
  });

  it('ActorsDevWithAuth prefers a real BetterAuth session and falls back to dev headers', async () => {
    const authLayer = makeAuthLayer();
    const actorsLayer = BetterAuth.ActorsDevWithAuth.pipe(Layer.provideMerge(authLayer));

    await Effect.runPromise(
      Effect.gen(function* () {
        const auth = yield* Auth;
        const actors = yield* Actors;

        const devActor = yield* actors.fromHeaders({
          'x-dev-user-id': 'dev-u1',
          'x-dev-organization-id': 'dev-org1',
        });
        expect(devActor).toEqual({ userId: 'dev-u1', organizationId: 'dev-org1' });

        const signUpResponse = yield* auth.handleRequest(
          new Request(`${testOrigin}/api/auth/sign-up/email`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              origin: testOrigin,
            },
            body: JSON.stringify({
              name: 'Linus',
              email: 'linus@example.com',
              password: 'dev-auth-password-123',
            }),
          }),
        );
        const sessionCookie = cookieHeader(signUpResponse);
        const authedActor = yield* actors.fromHeaders({
          cookie: sessionCookie,
          'x-dev-user-id': 'dev-u1',
        });
        expect(authedActor.userId).not.toBe('dev-u1');
      }).pipe(Effect.provide(actorsLayer)),
    );
  });

  it('resolveAuthSecret persists and reuses a generated secret beside a file database', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'clutch-auth-secret-'));
    try {
      const dbPath = path.join(dir, 'app.sqlite');
      const first = BetterAuth.resolveAuthSecret(dbPath);
      const second = BetterAuth.resolveAuthSecret(dbPath);
      expect(first.length).toBeGreaterThanOrEqual(64);
      expect(second).toBe(first);
      expect(BetterAuth.resolveAuthSecret(dbPath, 'a'.repeat(32))).toBe('a'.repeat(32));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('issues a set-auth-token Bearer header and authenticates Bearer sessions', async () => {
    const authLayer = makeAuthLayer();

    await Effect.runPromise(
      Effect.gen(function* () {
        const auth = yield* Auth;

        const signUpResponse = yield* auth.handleRequest(
          new Request(`${testOrigin}/api/auth/sign-up/email`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              origin: testOrigin,
            },
            body: JSON.stringify({
              name: 'Ada Native',
              email: 'ada-native@example.com',
              password: 'correct-horse-battery-staple',
            }),
          }),
        );
        expect(signUpResponse.status).toBe(200);
        const bearerToken = signUpResponse.headers.get('set-auth-token');
        expect(typeof bearerToken).toBe('string');
        expect((bearerToken ?? '').length).toBeGreaterThan(0);

        const actorFromBearer = yield* auth.sessionFromHeaders({
          authorization: `Bearer ${bearerToken ?? ''}`,
        });
        expect(Option.isSome(actorFromBearer)).toBe(true);
        const actor = Option.getOrThrow(actorFromBearer);
        expect(actor.userId.length).toBeGreaterThan(0);
        expect(actor.organizationId.length).toBeGreaterThan(0);
      }).pipe(Effect.provide(authLayer)),
    );
  });

  it('generates a stable household invite code and lets a second user join the shared household', async () => {
    const authLayer = makeAuthLayer();

    await Effect.runPromise(
      Effect.gen(function* () {
        const auth = yield* Auth;

        const firstSignUp = yield* auth.handleRequest(
          new Request(`${testOrigin}/api/auth/sign-up/email`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', origin: testOrigin },
            body: JSON.stringify({
              name: 'Alex',
              email: 'alex@example.com',
              password: 'correct-horse-battery-staple',
            }),
          }),
        );
        expect(firstSignUp.status).toBe(200);
        const firstToken = firstSignUp.headers.get('set-auth-token') ?? '';
        const firstActor = Option.getOrThrow(
          yield* auth.sessionFromHeaders({ authorization: `Bearer ${firstToken}` }),
        );

        const firstInfo = yield* auth.householdInfo(firstActor);
        expect(firstInfo.organizationId).toBe(firstActor.organizationId);
        expect(firstInfo.inviteCode).toMatch(/^FOND-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/u);
        expect(firstInfo.members).toEqual([
          { id: firstActor.userId, name: 'Alex', email: 'alex@example.com' },
        ]);

        const repeatInfo = yield* auth.householdInfo(firstActor);
        expect(repeatInfo.inviteCode).toBe(firstInfo.inviteCode);

        const secondSignUp = yield* auth.handleRequest(
          new Request(`${testOrigin}/api/auth/sign-up/email`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', origin: testOrigin },
            body: JSON.stringify({
              name: 'Sam',
              email: 'sam@example.com',
              password: 'another-strong-password-123',
            }),
          }),
        );
        expect(secondSignUp.status).toBe(200);
        const secondToken = secondSignUp.headers.get('set-auth-token') ?? '';
        const secondActorBefore = Option.getOrThrow(
          yield* auth.sessionFromHeaders({ authorization: `Bearer ${secondToken}` }),
        );
        expect(secondActorBefore.organizationId).not.toBe(firstActor.organizationId);

        const badJoin = yield* auth.joinHousehold(secondActorBefore.userId, 'FOND-000000');
        expect(badJoin.ok).toBe(false);

        const joined = yield* auth.joinHousehold(
          secondActorBefore.userId,
          `  ${firstInfo.inviteCode.toLowerCase()}  `,
        );
        expect(joined).toEqual({ ok: true, organizationId: firstActor.organizationId });

        const secondActorAfter = Option.getOrThrow(
          yield* auth.sessionFromHeaders({ authorization: `Bearer ${secondToken}` }),
        );
        expect(secondActorAfter.organizationId).toBe(firstActor.organizationId);

        const sharedInfo = yield* auth.householdInfo(secondActorAfter);
        expect(sharedInfo.organizationId).toBe(firstActor.organizationId);
        expect(sharedInfo.inviteCode).toBe(firstInfo.inviteCode);
        expect(sharedInfo.members).toEqual([
          { id: firstActor.userId, name: 'Alex', email: 'alex@example.com' },
          { id: secondActorAfter.userId, name: 'Sam', email: 'sam@example.com' },
        ]);
      }).pipe(Effect.provide(authLayer)),
    );
  });
});
