import { mkdirSync } from 'node:fs';
import path from 'node:path';

import { BunHttpServer, BunRuntime } from '@effect/platform-bun';
import * as BetterAuth from '@repo/identity/runtime/better-auth.server';
import { Actors } from '@repo/identity/service/actors';
import * as WebhookSignature from '@repo/notes/service/webhook-signature';
import * as Database from '@repo/sync/runtime/database.server';
import * as TypesSessionEnded from '@repo/sync/types/session-ended';
import * as Tailnet from '@repo/sync/types/tailnet';
import { Config, Effect, Layer, Option } from 'effect';

import { authDatabasePath } from '@/auth-db';
import { api } from '@/server';
import type { TestPackage } from '@/server';

/**
 * The actors of production: BetterAuth sessions over the app's SQLite database.
 * Production never trusts development actor headers or cookies; any request
 * without a valid session ends with `SessionEnded`.
 */
const ActorsLive = BetterAuth.ActorsBetterAuth(() =>
  Effect.die(new TypesSessionEnded.SessionEnded({ code: TypesSessionEnded.sessionEndedCode })),
);

/**
 * The actors of public mode, which `APP_ACCESS=public` selects: every
 * request is an anonymous visitor, who has no session, no user and no
 * organization. Every sync command and load is tenant-scoped, so a visitor
 * reaches none: the sync socket closes with code 4401 at its upgrade, and an
 * MCP tool call gets HTTP 401. A visitor reaches only HTTP routes that ask
 * `Actors` for nothing. See docs/contributing/architecture/request-context.md#public-mode.
 */
const ActorsPublic: Layer.Layer<Actors> = Layer.succeed(Actors)({
  access: 'public',
  fromHeaders: () =>
    Effect.die(new TypesSessionEnded.SessionEnded({ code: TypesSessionEnded.sessionEndedCode })),
});

const MAX_REQUEST_BODY_BYTES = 8 * 1024 * 1024;

/**
 * The composition root of the API. Both development and production run on
 * SQLite (`DATABASE_PATH`, defaulting to `.data/app.sqlite`) for sync and
 * domain tables, with BetterAuth mounted at `/api/auth/*` on its sibling
 * `<name>-auth<ext>` file (`.sqlite` when `DATABASE_PATH` has no extension).
 * Production (`APP_ENV=production`, the default) runs `ActorsLive` and never
 * honors development headers. Development (`APP_ENV=development`, set by the
 * API's `dev` target) runs `ActorsDevWithAuth`, which honors real BetterAuth
 * cookies first and falls back to development headers or cookies when none is
 * present. `APP_ACCESS=public` runs `ActorsPublic` in either environment for a
 * product with no sign-in.
 */
const app = (more: ReadonlyArray<TestPackage>) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const environment = yield* Config.Literals(['development', 'production'], 'APP_ENV').pipe(
        Config.withDefault('production'),
      );
      const production = environment === 'production';
      const access = yield* Config.Literals(['sign-in', 'public'], 'APP_ACCESS').pipe(
        Config.withDefault('sign-in'),
      );
      const databasePath = yield* Config.String('DATABASE_PATH').pipe(
        Config.withDefault('.data/app.sqlite'),
      );
      if (databasePath !== ':memory:') {
        mkdirSync(path.dirname(databasePath), { recursive: true });
      }
      if (access === 'public') {
        return api(Database.DatabaseSqlite(databasePath), more).pipe(Layer.provide(ActorsPublic));
      }
      const explicitSecret = yield* Config.option(Config.String('BETTER_AUTH_SECRET'));
      const explicitBaseURL = yield* Config.option(Config.String('BETTER_AUTH_URL'));
      const portlessURL = yield* Config.option(Config.String('PORTLESS_URL'));
      const port = yield* Config.Port('PORT').pipe(Config.withDefault(4000));
      const trimmedExplicitSecret = Option.map(explicitSecret, (value) => value.trim());
      if (Option.isSome(trimmedExplicitSecret) && trimmedExplicitSecret.value.length < 32) {
        return yield* Effect.fail(
          new Error('BETTER_AUTH_SECRET must be at least 32 characters when set.'),
        );
      }
      const trimmedExplicitBaseURL = Option.map(explicitBaseURL, (value) => value.trim());
      if (production) {
        if (
          Option.isSome(trimmedExplicitBaseURL) &&
          !trimmedExplicitBaseURL.value.startsWith('https://')
        ) {
          return yield* Effect.fail(
            new Error('BETTER_AUTH_URL must use https:// when APP_ENV=production.'),
          );
        }
        if (Option.isNone(trimmedExplicitBaseURL)) {
          yield* Effect.logWarning(
            'BETTER_AUTH_URL is not set in production; falling back to local HTTP base URL.',
          );
        }
        if (Option.isNone(trimmedExplicitSecret)) {
          yield* Effect.logWarning(
            'BETTER_AUTH_SECRET is not set in production; using persisted auth-secret file beside DATABASE_PATH.',
          );
        }
      }
      const baseURL = Option.getOrElse(
        Option.orElse(trimmedExplicitBaseURL, () => portlessURL),
        () => `http://127.0.0.1:${port}`,
      );
      const syncOrigins = yield* Config.String('SYNC_ORIGINS').pipe(Config.withDefault(''));
      const dnsName = yield* Config.String('DEV_TAILNET_HOST').pipe(Config.withDefault(''));
      const tailnet = production ? undefined : Tailnet.tailnetHost(dnsName);
      const trustedOrigins = [
        ...syncOrigins
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean),
        // BetterAuth matches the default HTTPS port separately from explicit ports.
        ...(tailnet ? [`https://${tailnet}`, `https://${tailnet}:*`] : []),
      ];
      const appleClientId = yield* Config.option(Config.String('APPLE_CLIENT_ID'));
      const appleClientSecret = yield* Config.option(Config.String('APPLE_CLIENT_SECRET'));
      const appleBundleIdsRaw = yield* Config.option(Config.String('APPLE_APP_BUNDLE_IDS'));
      const defaultBundleIds = production
        ? BetterAuth.productionAppleBundleIds
        : BetterAuth.devAppleBundleIds;
      const parsedBundleIds = Option.match(appleBundleIdsRaw, {
        onNone: () => defaultBundleIds,
        onSome: (raw) => {
          const ids = raw
            .split(',')
            .map((id) => id.trim())
            .filter(Boolean);
          return ids.length > 0 ? ids : defaultBundleIds;
        },
      });
      const authLayer = BetterAuth.AuthBetterAuth({
        databasePath: authDatabasePath(databasePath),
        secret: BetterAuth.resolveAuthSecret(
          databasePath,
          Option.getOrUndefined(trimmedExplicitSecret),
        ),
        baseURL,
        allowLocalhostOrigins: !production,
        ...(trustedOrigins.length > 0 ? { trustedOrigins } : {}),
        apple: {
          clientId: Option.getOrUndefined(appleClientId),
          clientSecret: Option.getOrUndefined(appleClientSecret),
          appBundleIdentifiers: parsedBundleIds,
        },
      });
      const actors = (production ? ActorsLive : BetterAuth.ActorsDevWithAuth).pipe(
        Layer.provideMerge(authLayer),
      );
      return api(Database.DatabaseSqlite(databasePath), more).pipe(Layer.provide(actors));
    }),
  );

const http = Layer.unwrap(
  Effect.map(Config.Port('PORT').pipe(Config.withDefault(4000)), (port) =>
    BunHttpServer.layer({ port, maxRequestBodySize: MAX_REQUEST_BODY_BYTES }),
  ),
);

/**
 * Runs the API until the process stops. A test entry adds its own packages in
 * `more`, so a spawned API can offer a tool that the product packages do not.
 */
export function launch(more: ReadonlyArray<TestPackage> = []) {
  BunRuntime.runMain(
    Layer.launch(
      app(more).pipe(Layer.provide(WebhookSignature.WebhookSignatureLive), Layer.provide(http)),
    ),
  );
}

if (import.meta.main) {
  launch();
}
