import * as Access from '@repo/access/contract/access';
import type { Space } from '@repo/access/contract/access';
import * as RepoSchema from '@repo/access/repo/schema';
import type { SpaceRow } from '@repo/access/repo/schema';
import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import { Effect, Schema } from 'effect';

const decodeSpaceRows = Schema.decodeUnknownEffect(Schema.Array(RepoSchema.SpaceDbRow));

function fromDbRow(row: RepoSchema.SpaceDbRow): SpaceRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

/** The public record of a row. The table shape stays inside this package. */
export function toRecord(row: SpaceRow): Space {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** The row of a record, in one organization. */
export function toRow(record: Space, organizationId: string): SpaceRow {
  return {
    id: record.id,
    organizationId,
    name: record.name,
    createdAt: new Date(record.createdAt),
    updatedAt: new Date(record.updatedAt),
  };
}

/** The change that tells each client in the organization about a space. */
export function spaceChange(row: SpaceRow) {
  return Change.upsertChange(Access.spaceRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findSpace(db: SqlDatabase, organizationId: string, id: string) {
  return db`
    SELECT id, organization_id, name, created_at, updated_at
    FROM spaces
    WHERE id = ${id} AND organization_id = ${organizationId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeSpaceRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function insertSpace(db: SqlDatabase, row: SpaceRow) {
  return db`
    INSERT INTO spaces (id, organization_id, name, created_at, updated_at)
    VALUES (
      ${row.id},
      ${row.organizationId},
      ${row.name},
      ${row.createdAt.getTime()},
      ${row.updatedAt.getTime()}
    )
    RETURNING id, organization_id, name, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodeSpaceRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('spaces')),
  );
}
