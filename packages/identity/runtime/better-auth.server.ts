import { Database as SqliteDatabase } from 'bun:sqlite';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { devActor } from '@repo/identity/config/dev';
import { Actors } from '@repo/identity/service/actors';
import type { RequestHeaders } from '@repo/identity/service/actors';
import { Auth } from '@repo/identity/service/auth';
import type { Actor } from '@repo/identity/types/actor';
import type {
  HouseholdInfo,
  HouseholdMember,
  JoinHouseholdResult,
} from '@repo/identity/types/auth';
import { betterAuth } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { bearer } from 'better-auth/plugins/bearer';
import { Clock, Data, Effect, Layer, Option } from 'effect';
import { SecureRandom } from 'effect/crypto';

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

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateInviteCode(): string {
  const bytes = SecureRandom.randomBytesUnsafe(6);
  let suffix = '';
  for (const byte of bytes) {
    suffix += INVITE_ALPHABET[byte & 31] ?? 'A';
  }
  return `FOND-${suffix}`;
}

class InviteCodeGenerationError extends Data.TaggedError('InviteCodeGenerationError')<{
  readonly organizationId: string;
}> {}

function ensureInviteCode(
  sqlite: SqliteDatabase,
  organizationId: string,
  now: number,
): string | undefined {
  const selectStmt = sqlite.query<{ invite_code: string }, [string]>(
    'SELECT invite_code FROM household_invite WHERE organization_id = ?',
  );
  const existing = selectStmt.get(organizationId);
  if (existing) {
    return existing.invite_code;
  }
  const insertStmt = sqlite.query<null, [string, string, number]>(
    'INSERT OR IGNORE INTO household_invite (organization_id, invite_code, created_at) VALUES (?, ?, ?)',
  );
  for (let attempt = 0; attempt < 8; attempt += 1) {
    insertStmt.run(organizationId, generateInviteCode(), now);
    const inserted = selectStmt.get(organizationId);
    if (inserted) {
      return inserted.invite_code;
    }
  }
  return undefined;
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

      const auth = betterAuth({
        database: sqlite,
        secret: config.secret,
        ...(config.baseURL ? { baseURL: config.baseURL } : {}),
        basePath: '/api/auth',
        trustedOrigins: [
          ...defaultTrustedOrigins(config.baseURL, config.allowLocalhostOrigins ?? true),
          ...(config.trustedOrigins ?? []),
        ],
        emailAndPassword: {
          enabled: true,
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
                return Promise.resolve({
                  data: {
                    ...created,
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
      yield* Effect.sync(() => {
        sqlite.run(`
          CREATE TABLE IF NOT EXISTS household_invite (
            organization_id TEXT PRIMARY KEY,
            invite_code TEXT NOT NULL UNIQUE,
            created_at INTEGER NOT NULL
          )
        `);
      });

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

      const householdInfo = (actor: Actor): Effect.Effect<HouseholdInfo, unknown> =>
        Effect.gen(function* () {
          const now = yield* Clock.currentTimeMillis;
          const inviteCode = yield* Effect.try(() =>
            ensureInviteCode(sqlite, actor.organizationId, now),
          );
          if (inviteCode === undefined) {
            return yield* new InviteCodeGenerationError({
              organizationId: actor.organizationId,
            });
          }
          const rows = yield* Effect.try(() =>
            sqlite
              .query<HouseholdMember, [string]>(
                'SELECT id, name, email FROM "user" WHERE organizationId = ? ORDER BY name ASC, email ASC',
              )
              .all(actor.organizationId),
          );
          return {
            organizationId: actor.organizationId,
            inviteCode,
            members: rows.map((row) => ({
              id: row.id,
              name: row.name,
              email: row.email,
            })),
          };
        });

      const joinHousehold = (
        userId: string,
        rawCode: string,
      ): Effect.Effect<JoinHouseholdResult, unknown> =>
        Effect.try(() => {
          const normalized = rawCode.trim().toUpperCase();
          if (!normalized) {
            return {
              ok: false,
              message: 'Invite code not found. Check the code and try again.',
            };
          }
          const invite = sqlite
            .query<{ organization_id: string }, [string]>(
              'SELECT organization_id FROM household_invite WHERE invite_code = ?',
            )
            .get(normalized);
          if (!invite) {
            return {
              ok: false,
              message: 'Invite code not found. Check the code and try again.',
            };
          }
          sqlite
            .query<null, [string, string]>('UPDATE "user" SET organizationId = ? WHERE id = ?')
            .run(invite.organization_id, userId);
          return { ok: true, organizationId: invite.organization_id };
        });

      return Auth.of({
        handleRequest: (request) => Effect.tryPromise(() => auth.handler(request)),
        sessionFromHeaders,
        householdInfo,
        joinHousehold,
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
