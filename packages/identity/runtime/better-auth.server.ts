import { Database as SqliteDatabase } from 'bun:sqlite';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { devActor } from '@repo/identity/config/dev';
import * as Household from '@repo/identity/runtime/household.server';
import { Actors } from '@repo/identity/service/actors';
import type { RequestHeaders } from '@repo/identity/service/actors';
import { Auth } from '@repo/identity/service/auth';
import type { Actor } from '@repo/identity/types/actor';
import { betterAuth } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { bearer } from 'better-auth/plugins/bearer';
import { Effect, Layer, Option } from 'effect';
import { SecureRandom } from 'effect/crypto';

export const productionAppleBundleIds: ReadonlyArray<string> = ['dev.eggdev.fond'];

export const devAppleBundleIds: ReadonlyArray<string> = ['dev.eggdev.fond', 'dev.eggdev.fond.dev'];

export const defaultAppleBundleIds: ReadonlyArray<string> = productionAppleBundleIds;

export type AuthAppleConfig = {
  readonly clientId?: string | undefined;
  readonly clientSecret?: string | undefined;
  readonly appBundleIdentifiers?: ReadonlyArray<string> | undefined;
  readonly verifyIdToken?: ((token: string, nonce?: string) => Promise<boolean>) | undefined;
};

export type AuthConfig = {
  /** Path to the SQLite database file, or `':memory:'` for tests. */
  readonly databasePath: string;
  /** Signing secret for BetterAuth cookies and tokens (at least 32 chars). */
  readonly secret: string;
  /** Optional public base URL (for example `https://api.clutch.localhost:1355`). */
  readonly baseURL?: string;
  /** Additional trusted origins allowed to send credentialed auth requests. */
  readonly trustedOrigins?: ReadonlyArray<string>;
  /** Allow loopback/localhost origins (for development and local tests only; false in production). */
  readonly allowLocalhostOrigins?: boolean;
  /** Optional Sign in with Apple settings (native bundle IDs + optional Web OAuth credentials). */
  readonly apple?: AuthAppleConfig | undefined;
};

/**
 * Resolves the BetterAuth signing secret: uses `explicit` when configured,
 * otherwise persists a random 32-byte hex secret beside file-backed SQLite
 * databases so sessions survive restarts without blocking first deploy.
 */
export function resolveAuthSecret(databasePath: string, explicit?: string): string {
  if (explicit && explicit.length >= 32) {
    return explicit;
  }
  if (databasePath === ':memory:') {
    return Buffer.from(SecureRandom.randomBytesUnsafe(32)).toString('hex');
  }
  const secretFile = path.join(path.dirname(databasePath), 'auth-secret');
  if (existsSync(secretFile)) {
    const stored = readFileSync(secretFile, 'utf-8').trim();
    if (stored.length >= 32) {
      return stored;
    }
  }
  mkdirSync(path.dirname(secretFile), { recursive: true });
  const generated = Buffer.from(SecureRandom.randomBytesUnsafe(32)).toString('hex');
  writeFileSync(secretFile, `${generated}\n`, { mode: 0o600 });
  return generated;
}

/** Converts lowercased Effect request headers into Web `Headers` for BetterAuth. */
function toWebHeaders(headers: RequestHeaders): Headers {
  const result = new Headers();
  for (const [key, value] of Object.entries(headers)) {
    if (value !== undefined) {
      result.set(key, value);
    }
  }
  return result;
}

function cookie(headers: RequestHeaders, name: string): string | undefined {
  const pair = (headers['cookie'] ?? '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return pair === undefined ? undefined : decodeURIComponent(pair.slice(name.length + 1));
}

function readOrganizationId(value: object): string | undefined {
  if (!('organizationId' in value)) {
    return undefined;
  }
  const field = value.organizationId;
  return typeof field === 'string' && field.length > 0 ? field : undefined;
}

function resolveUserName(name: string | undefined, email: string | undefined): string {
  const trimmed = name?.trim() ?? '';
  if (trimmed.length > 0) {
    return trimmed;
  }
  const localPart = email?.split('@')[0]?.trim() ?? '';
  return localPart.length > 0 ? localPart : 'Member';
}

function defaultTrustedOrigins(baseURL?: string, allowLocalhost = true): string[] {
  const origins = allowLocalhost
    ? ['http://localhost:*', 'http://127.0.0.1:*', 'http://*.localhost:*', 'https://*.localhost:*']
    : [];
  if (baseURL && URL.canParse(baseURL)) {
    origins.push(new URL(baseURL).origin);
  }
  return origins;
}

function resolveAppleOptions(apple?: AuthAppleConfig, allowLocalhost = true) {
  const fallbackBundleIds = allowLocalhost ? devAppleBundleIds : productionAppleBundleIds;
  const bundleIds =
    apple?.appBundleIdentifiers && apple.appBundleIdentifiers.length > 0
      ? [...apple.appBundleIdentifiers]
      : [...fallbackBundleIds];
  const primaryBundleId = bundleIds[0] ?? 'dev.eggdev.fond';
  const clientId = apple?.clientId?.trim() || undefined;
  const clientSecret = apple?.clientSecret?.trim() || undefined;
  const audience = [...new Set([...bundleIds, ...(clientId ? [clientId] : [])])];
  return {
    webEnabled: Boolean(clientId && clientSecret),
    provider: {
      clientId: clientId ?? primaryBundleId,
      clientSecret: clientSecret ?? '',
      appBundleIdentifier: primaryBundleId,
      audience,
      ...(apple?.verifyIdToken ? { verifyIdToken: apple.verifyIdToken } : {}),
    },
  };
}

/**
 * Live `Auth` Layer backed by BetterAuth over the project's SQLite database
 * using BetterAuth's native `bun:sqlite` adapter. Runs BetterAuth migrations on
 * start and closes the SQLite connection on scope exit.
 */
export function AuthBetterAuth(config: AuthConfig) {
  return Layer.effect(Auth)(
    Effect.gen(function* () {
      const sqlite = yield* Effect.acquireRelease(
        Effect.sync(() => {
          if (config.databasePath !== ':memory:') {
            mkdirSync(path.dirname(config.databasePath), { recursive: true });
          }
          const db = new SqliteDatabase(config.databasePath, { create: true });
          if (config.databasePath !== ':memory:') {
            db.run('PRAGMA journal_mode = WAL');
          }
          db.run('PRAGMA busy_timeout = 5000');
          db.run('PRAGMA foreign_keys = ON');
          return db;
        }),
        (db) => Effect.sync(() => db.close()),
      );

      const appleOptions = resolveAppleOptions(config.apple, config.allowLocalhostOrigins ?? true);

      const auth = betterAuth({
        database: sqlite,
        secret: config.secret,
        ...(config.baseURL ? { baseURL: config.baseURL } : {}),
        basePath: '/api/auth',
        trustedOrigins: [
          'https://appleid.apple.com',
          ...defaultTrustedOrigins(config.baseURL, config.allowLocalhostOrigins ?? true),
          ...(config.trustedOrigins ?? []),
        ],
        emailAndPassword: {
          enabled: true,
        },
        socialProviders: {
          apple: appleOptions.provider,
        },
        plugins: [bearer()],
        user: {
          additionalFields: {
            organizationId: {
              type: 'string',
              required: false,
              input: false,
            },
          },
        },
        databaseHooks: {
          user: {
            create: {
              before: (created) => {
                const organizationId = readOrganizationId(created) ?? SecureRandom.uuidV4Unsafe();
                const name = resolveUserName(created.name, created.email);
                return Promise.resolve({
                  data: {
                    ...created,
                    name,
                    organizationId,
                  },
                });
              },
            },
          },
        },
      });

      const migrations = yield* Effect.tryPromise(() => getMigrations(auth.options));
      yield* Effect.tryPromise(() => migrations.runMigrations());
      yield* Effect.sync(() => Household.initHouseholdTable(sqlite));

      const sessionFromHeaders = (headers: RequestHeaders) =>
        Effect.tryPromise(() => auth.api.getSession({ headers: toWebHeaders(headers) })).pipe(
          Effect.map((result): Option.Option<Actor> => {
            if (!result?.user) {
              return Option.none();
            }
            const organizationId = readOrganizationId(result.user) ?? result.user.id;
            return Option.some({ userId: result.user.id, organizationId });
          }),
        );

      return Auth.of({
        handleRequest: (request) => Effect.tryPromise(() => auth.handler(request)),
        sessionFromHeaders,
        householdInfo: (actor) => Household.readHouseholdInfo(sqlite, actor),
        joinHousehold: (userId, rawCode) => Household.joinHouseholdByCode(sqlite, userId, rawCode),
        appleWebEnabled: appleOptions.webEnabled,
      });
    }),
  );
}

/**
 * Production `Actors` Layer backed by BetterAuth sessions. Never trusts dev
 * headers or cookies: any request without a valid BetterAuth session invokes
 * `onNoSession`.
 */
export function ActorsBetterAuth(onNoSession: () => Effect.Effect<never>) {
  return Layer.effect(Actors)(
    Effect.gen(function* () {
      const auth = yield* Auth;
      return Actors.of({
        access: 'sign-in',
        fromHeaders: (headers) =>
          auth.sessionFromHeaders(headers).pipe(
            Effect.orDie,
            Effect.flatMap(
              Option.match({
                onNone: onNoSession,
                onSome: Effect.succeed,
              }),
            ),
          ),
      });
    }),
  );
}

/**
 * Development `Actors` Layer: honors real BetterAuth session cookies first so
 * local sign-up and sign-in work end to end, and falls back to dev headers,
 * dev cookies, or the configured dev actor when no BetterAuth session is present.
 */
export const ActorsDevWithAuth = Layer.effect(Actors)(
  Effect.gen(function* () {
    const auth = yield* Auth;
    const fallback = yield* devActor;
    return Actors.of({
      access: 'sign-in',
      fromHeaders: (headers) =>
        auth.sessionFromHeaders(headers).pipe(
          Effect.orElseSucceed(() => Option.none<Actor>()),
          Effect.map(
            Option.getOrElse((): Actor => ({
              userId: headers['x-dev-user-id'] ?? cookie(headers, 'dev-user-id') ?? fallback.userId,
              organizationId:
                headers['x-dev-organization-id'] ??
                cookie(headers, 'dev-organization-id') ??
                fallback.organizationId,
            })),
          ),
        ),
    });
  }),
);
