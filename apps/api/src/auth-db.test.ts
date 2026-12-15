import { expect, test } from 'bun:test';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as BetterAuth from '@repo/identity/runtime/better-auth.server';
import { Auth } from '@repo/identity/service/auth';
import { Effect, Option } from 'effect';

import { authDatabasePath } from '@/auth-db';

test('authDatabasePath places BetterAuth beside file databases and keeps :memory:', () => {
  expect(authDatabasePath(':memory:')).toBe(':memory:');
  expect(authDatabasePath('.data/app.sqlite')).toBe(path.join('.data', 'app-auth.sqlite'));
  expect(authDatabasePath('/var/lib/clutch/prod.db')).toBe('/var/lib/clutch/prod-auth.db');
});

test('BetterAuth runs fresh sign-up and session lookup in the sibling auth database', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'clutch-auth-db-'));
  try {
    const appDb = path.join(dir, 'app.sqlite');
    const authDb = authDatabasePath(appDb);
    const secret = BetterAuth.resolveAuthSecret(appDb);
    const origin = 'http://127.0.0.1:4111';

    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const auth = yield* Auth;
          const signUp = yield* auth.handleRequest(
            new Request(`${origin}/api/auth/sign-up/email`, {
              method: 'POST',
              headers: { 'content-type': 'application/json', origin },
              body: JSON.stringify({
                name: 'Grace Hopper',
                email: 'grace@clutch.test',
                password: 'correct-horse-battery-staple',
              }),
            }),
          );
          expect(signUp.status).toBe(200);
          const cookie = signUp.headers
            .getSetCookie()
            .map((entry) => entry.split(';')[0] ?? '')
            .join('; ');
          const actor = yield* auth.sessionFromHeaders({ cookie });
          expect(Option.isSome(actor)).toBe(true);
        }).pipe(
          Effect.provide(
            BetterAuth.AuthBetterAuth({ databasePath: authDb, secret, baseURL: origin }),
          ),
        ),
      ),
    );

    expect(existsSync(authDb)).toBe(true);
    expect(existsSync(appDb)).toBe(false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
