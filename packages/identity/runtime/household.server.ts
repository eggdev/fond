import type { Database as SqliteDatabase } from 'bun:sqlite';

import type { Actor } from '@repo/identity/types/actor';
import type {
  HouseholdInfo,
  HouseholdMember,
  JoinHouseholdResult,
} from '@repo/identity/types/auth';
import { Clock, Data, Effect } from 'effect';
import { SecureRandom } from 'effect/crypto';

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

export function initHouseholdTable(sqlite: SqliteDatabase): void {
  sqlite.run(`
    CREATE TABLE IF NOT EXISTS household_invite (
      organization_id TEXT PRIMARY KEY,
      invite_code TEXT NOT NULL UNIQUE,
      created_at INTEGER NOT NULL
    )
  `);
  sqlite.run('CREATE INDEX IF NOT EXISTS user_organization_id_idx ON "user" (organizationId)');
}

export function readHouseholdInfo(
  sqlite: SqliteDatabase,
  actor: Actor,
): Effect.Effect<HouseholdInfo, unknown> {
  return Effect.gen(function* () {
    const now = yield* Clock.currentTimeMillis;
    const inviteCode = yield* Effect.try(() => ensureInviteCode(sqlite, actor.organizationId, now));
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
}

export function joinHouseholdByCode(
  sqlite: SqliteDatabase,
  userId: string,
  rawCode: string,
): Effect.Effect<JoinHouseholdResult, unknown> {
  return Effect.try(() => {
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
}
