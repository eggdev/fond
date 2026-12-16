import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import * as Contract from '@repo/workout/contract/workout';
import type { HouseholdEquipmentRecord } from '@repo/workout/contract/workout';
import * as RepoSchema from '@repo/workout/repo/schema';
import type { HouseholdEquipmentDbRow, HouseholdEquipmentRow } from '@repo/workout/repo/schema';
import { Effect, Schema } from 'effect';

const decodeRows = Schema.decodeUnknownEffect(Schema.Array(RepoSchema.HouseholdEquipmentDbRow));

function fromDbRow(row: HouseholdEquipmentDbRow): HouseholdEquipmentRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    spaceId: row.space_id,
    item: row.item,
    count: row.count,
    weightsJson: row.weights_json,
    note: row.note,
    updatedAt: new Date(row.updated_at),
  };
}

export function toRecord(row: HouseholdEquipmentRow): HouseholdEquipmentRecord {
  return {
    id: row.id,
    spaceId: row.spaceId,
    item: row.item,
    count: row.count,
    weightsJson: row.weightsJson,
    note: row.note,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toRow(
  record: HouseholdEquipmentRecord,
  organizationId: string,
): HouseholdEquipmentRow {
  return {
    id: record.id,
    organizationId,
    spaceId: record.spaceId,
    item: record.item,
    count: record.count,
    weightsJson: record.weightsJson,
    note: record.note,
    updatedAt: new Date(record.updatedAt),
  };
}

export function toChange(row: HouseholdEquipmentRow) {
  return Change.upsertChange(Contract.householdEquipmentRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findEquipment(db: SqlDatabase, organizationId: string, id: string) {
  return db`
    SELECT id, organization_id, space_id, item, count, weights_json, note, updated_at
    FROM household_equipment
    WHERE id = ${id} AND organization_id = ${organizationId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function listEquipment(db: SqlDatabase, organizationId: string, spaceId: string) {
  return db`
    SELECT id, organization_id, space_id, item, count, weights_json, note, updated_at
    FROM household_equipment
    WHERE organization_id = ${organizationId} AND space_id = ${spaceId}
    ORDER BY item ASC
  `.pipe(
    Effect.flatMap(decodeRows),
    Effect.map((rows) => rows.map(fromDbRow)),
  );
}

export function upsertEquipment(db: SqlDatabase, row: HouseholdEquipmentRow) {
  return db`
    INSERT INTO household_equipment (
      id, organization_id, space_id, item, count, weights_json, note, updated_at
    )
    VALUES (
      ${row.id},
      ${row.organizationId},
      ${row.spaceId},
      ${row.item},
      ${row.count},
      ${row.weightsJson},
      ${row.note},
      ${row.updatedAt.getTime()}
    )
    ON CONFLICT (id) DO UPDATE SET
      space_id = excluded.space_id,
      item = excluded.item,
      count = excluded.count,
      weights_json = excluded.weights_json,
      note = excluded.note,
      updated_at = excluded.updated_at
    RETURNING id, organization_id, space_id, item, count, weights_json, note, updated_at
  `.pipe(
    Effect.flatMap(decodeRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('household_equipment')),
  );
}
