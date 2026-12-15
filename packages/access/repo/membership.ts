import * as Access from '@repo/access/contract/access';
import type { Membership } from '@repo/access/contract/access';
import * as RepoSchema from '@repo/access/repo/schema';
import type { MembershipRow } from '@repo/access/repo/schema';
import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import { Effect, Schema } from 'effect';

const decodeMembershipRows = Schema.decodeUnknownEffect(Schema.Array(RepoSchema.MembershipDbRow));
const decodeSpaceIdRows = Schema.decodeUnknownEffect(
  Schema.Array(Schema.Struct({ space_id: Schema.String })),
);

function fromDbRow(row: RepoSchema.MembershipDbRow): MembershipRow {
  return {
    organizationId: row.organization_id,
    spaceId: row.space_id,
    userId: row.user_id,
    joinedAt: new Date(row.joined_at),
  };
}

export function toRecord(row: MembershipRow): Membership {
  return {
    id: Access.membershipId(row.spaceId, row.userId),
    spaceId: row.spaceId,
    userId: row.userId,
    joinedAt: row.joinedAt.toISOString(),
  };
}

export function toRow(record: Membership, organizationId: string): MembershipRow {
  return {
    organizationId,
    spaceId: record.spaceId,
    userId: record.userId,
    joinedAt: new Date(record.joinedAt),
  };
}

/** The change that tells the user about a new membership. */
export function joinedChange(row: MembershipRow) {
  return Change.upsertChange(Access.membershipRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

/** The change that tells the user that a membership ended. */
export function leftChange(row: MembershipRow) {
  return Change.deleteChange(Access.membershipRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findMembership(
  db: SqlDatabase,
  organizationId: string,
  spaceId: string,
  userId: string,
) {
  return db`
    SELECT organization_id, space_id, user_id, joined_at
    FROM space_memberships
    WHERE organization_id = ${organizationId}
      AND space_id = ${spaceId}
      AND user_id = ${userId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeMembershipRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function insertMembership(db: SqlDatabase, row: MembershipRow) {
  return db`
    INSERT INTO space_memberships (organization_id, space_id, user_id, joined_at)
    VALUES (
      ${row.organizationId},
      ${row.spaceId},
      ${row.userId},
      ${row.joinedAt.getTime()}
    )
    RETURNING organization_id, space_id, user_id, joined_at
  `.pipe(
    Effect.flatMap(decodeMembershipRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('space_memberships')),
  );
}

export function deleteMembership(db: SqlDatabase, row: MembershipRow) {
  return db`
    DELETE FROM space_memberships
    WHERE organization_id = ${row.organizationId}
      AND space_id = ${row.spaceId}
      AND user_id = ${row.userId}
  `.pipe(Effect.asVoid);
}

/** The spaces that a user is a member of, not counting the general space. */
export function spacesOf(db: SqlDatabase, organizationId: string, userId: string) {
  return db`
    SELECT space_id
    FROM space_memberships
    WHERE organization_id = ${organizationId}
      AND user_id = ${userId}
  `.pipe(
    Effect.flatMap(decodeSpaceIdRows),
    Effect.map((rows) => rows.map((row) => row.space_id)),
  );
}
