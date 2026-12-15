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

function postJson(
  endpoint: string,
  body: object,
  extraHeaders?: globalThis.Record<string, string>,
) {
  return new Request(`${testOrigin}/api/auth${endpoint}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: testOrigin, ...extraHeaders },
    body: JSON.stringify(body),
  });
}

function makeFakeAppleJwt(claims: { sub: string; email: string; nonce?: string }): string {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      iss: 'https://appleid.apple.com',
      aud: 'dev.eggdev.fond',
      email_verified: true,
      ...claims,
    }),
  ).toString('base64url');
  return `${header}.${payload}.test-signature`;
}

function makeAuthLayer(databasePath = ':memory:', apple?: BetterAuth.AuthConfig['apple']) {
  return BetterAuth.AuthBetterAuth({
    databasePath,
    secret: BetterAuth.resolveAuthSecret(databasePath),
    baseURL: testOrigin,
    ...(apple ? { apple } : {}),
  });
}

describe('AuthBetterAuth', () => {
  it('signs up, resolves a session actor with organizationId, signs out, and signs back in', async () => {
    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const auth = yield* Auth;
        const signUpResponse = yield* auth.handleRequest(
          postJson('/sign-up/email', {
            name: 'Ada Lovelace',
            email: 'ada@example.com',
            password: 'correct-horse-battery-staple',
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
          postJson('/sign-out', {}, { cookie: signUpCookie }),
        );
        expect(signOutResponse.status).toBe(200);
        expect(Option.isNone(yield* auth.sessionFromHeaders({ cookie: signUpCookie }))).toBe(true);

        const signInResponse = yield* auth.handleRequest(
          postJson('/sign-in/email', {
            email: 'ada@example.com',
            password: 'correct-horse-battery-staple',
          }),
        );
        expect(signInResponse.status).toBe(200);
        const actorAfterSignIn = yield* auth.sessionFromHeaders({
          cookie: cookieHeader(signInResponse),
        });
        expect(Option.getOrThrow(actorAfterSignIn)).toEqual(firstActor);
        return firstActor;
      }).pipe(Effect.provide(makeAuthLayer())),
    );
    expect(result.userId).toBeTruthy();
  });

  it('ActorsBetterAuth rejects unauthenticated requests and ignores dev headers', async () => {
    const actorsLayer = BetterAuth.ActorsBetterAuth(() => Effect.die(new NoSession())).pipe(
      Layer.provideMerge(makeAuthLayer()),
    );

    await Effect.runPromise(
      Effect.gen(function* () {
        const auth = yield* Auth;
        const actors = yield* Actors;
        const anonymousExit = yield* Effect.exit(
          actors.fromHeaders({ 'x-dev-user-id': 'spoofed-user', 'x-dev-organization-id': 'org' }),
        );
        expect(Exit.isFailure(anonymousExit)).toBe(true);

        const signUpResponse = yield* auth.handleRequest(
          postJson('/sign-up/email', {
            name: 'Grace Hopper',
            email: 'grace@example.com',
            password: 'another-strong-password-123',
          }),
        );
        const resolved = yield* actors.fromHeaders({
          cookie: cookieHeader(signUpResponse),
          'x-dev-user-id': 'spoofed-user',
        });
        expect(resolved.userId).not.toBe('spoofed-user');
        expect(resolved.organizationId.length).toBeGreaterThan(0);
      }).pipe(Effect.provide(actorsLayer)),
    );
  });

  it('ActorsDevWithAuth prefers a real BetterAuth session and falls back to dev headers', async () => {
    const actorsLayer = BetterAuth.ActorsDevWithAuth.pipe(Layer.provideMerge(makeAuthLayer()));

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
          postJson('/sign-up/email', {
            name: 'Linus',
            email: 'linus@example.com',
            password: 'dev-auth-password-123',
          }),
        );
        const authedActor = yield* actors.fromHeaders({
          cookie: cookieHeader(signUpResponse),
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
      expect(first.length).toBeGreaterThanOrEqual(64);
      expect(BetterAuth.resolveAuthSecret(dbPath)).toBe(first);
      expect(BetterAuth.resolveAuthSecret(dbPath, 'a'.repeat(32))).toBe('a'.repeat(32));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('issues a set-auth-token Bearer header and authenticates Bearer sessions', async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const auth = yield* Auth;
        const signUpResponse = yield* auth.handleRequest(
          postJson('/sign-up/email', {
            name: 'Ada Native',
            email: 'ada-native@example.com',
            password: 'correct-horse-battery-staple',
          }),
        );
        expect(signUpResponse.status).toBe(200);
        const bearerToken = signUpResponse.headers.get('set-auth-token') ?? '';
        expect(bearerToken.length).toBeGreaterThan(0);

        const actor = Option.getOrThrow(
          yield* auth.sessionFromHeaders({ authorization: `Bearer ${bearerToken}` }),
        );
        expect(actor.userId.length).toBeGreaterThan(0);
        expect(actor.organizationId.length).toBeGreaterThan(0);
      }).pipe(Effect.provide(makeAuthLayer())),
    );
  });

  it('generates a stable household invite code and lets a second user join the shared household', async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const auth = yield* Auth;
        const firstSignUp = yield* auth.handleRequest(
          postJson('/sign-up/email', {
            name: 'Alex',
            email: 'alex@example.com',
            password: 'correct-horse-battery-staple',
          }),
        );
        const firstActor = Option.getOrThrow(
          yield* auth.sessionFromHeaders({
            authorization: `Bearer ${firstSignUp.headers.get('set-auth-token') ?? ''}`,
          }),
        );
        const firstInfo = yield* auth.householdInfo(firstActor);
        expect(firstInfo.inviteCode).toMatch(/^FOND-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/u);
        expect((yield* auth.householdInfo(firstActor)).inviteCode).toBe(firstInfo.inviteCode);

        const secondSignUp = yield* auth.handleRequest(
          postJson('/sign-up/email', {
            name: 'Sam',
            email: 'sam@example.com',
            password: 'another-strong-password-123',
          }),
        );
        const secondToken = secondSignUp.headers.get('set-auth-token') ?? '';
        const secondActorBefore = Option.getOrThrow(
          yield* auth.sessionFromHeaders({ authorization: `Bearer ${secondToken}` }),
        );
        expect(secondActorBefore.organizationId).not.toBe(firstActor.organizationId);
        expect((yield* auth.joinHousehold(secondActorBefore.userId, 'FOND-000000')).ok).toBe(false);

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
        expect(sharedInfo.members).toEqual([
          { id: firstActor.userId, name: 'Alex', email: 'alex@example.com' },
          { id: secondActorAfter.userId, name: 'Sam', email: 'sam@example.com' },
        ]);
      }).pipe(Effect.provide(makeAuthLayer())),
    );
  });

  it('signs in via Apple idToken, assigns organizationId, captures name, and falls back when name is absent', async () => {
    const authLayer = makeAuthLayer(':memory:', {
      verifyIdToken: (_token, nonce) => Promise.resolve(nonce === 'nonce-1' || nonce === undefined),
    });

    await Effect.runPromise(
      Effect.gen(function* () {
        const auth = yield* Auth;
        expect(auth.appleWebEnabled).toBe(false);

        const appleToken = makeFakeAppleJwt({
          sub: 'apple-sub-ada',
          email: 'ada@privaterelay.appleid.com',
          nonce: 'nonce-1',
        });
        const appleRes = yield* auth.handleRequest(
          postJson('/sign-in/social', {
            provider: 'apple',
            idToken: {
              token: appleToken,
              nonce: 'nonce-1',
              user: {
                name: { firstName: 'Ada', lastName: 'Lovelace' },
                email: 'ada@privaterelay.appleid.com',
              },
            },
          }),
        );
        expect(appleRes.status).toBe(200);
        const bearerToken = appleRes.headers.get('set-auth-token') ?? '';
        expect(bearerToken.length).toBeGreaterThan(0);

        const actor = Option.getOrThrow(
          yield* auth.sessionFromHeaders({ authorization: `Bearer ${bearerToken}` }),
        );
        expect(actor.organizationId.length).toBeGreaterThan(0);
        const info = yield* auth.householdInfo(actor);
        expect(info.members).toEqual([
          { id: actor.userId, name: 'Ada Lovelace', email: 'ada@privaterelay.appleid.com' },
        ]);

        const blankNameToken = makeFakeAppleJwt({
          sub: 'apple-sub-noname',
          email: 'relay-member@privaterelay.appleid.com',
        });
        const blankNameRes = yield* auth.handleRequest(
          postJson('/sign-in/social', {
            provider: 'apple',
            idToken: { token: blankNameToken },
          }),
        );
        expect(blankNameRes.status).toBe(200);
        const blankActor = Option.getOrThrow(
          yield* auth.sessionFromHeaders({
            authorization: `Bearer ${blankNameRes.headers.get('set-auth-token') ?? ''}`,
          }),
        );
        const blankInfo = yield* auth.householdInfo(blankActor);
        expect(blankInfo.members[0]?.name).toBe('relay-member');
      }).pipe(Effect.provide(authLayer)),
    );

    const webEnabled = await Effect.runPromise(
      Auth.use((auth) => Effect.succeed(auth.appleWebEnabled)).pipe(
        Effect.provide(
          makeAuthLayer(':memory:', {
            clientId: 'dev.eggdev.fond.web',
            clientSecret: 'apple-jwt-secret',
          }),
        ),
      ),
    );
    expect(webEnabled).toBe(true);
  });
});
