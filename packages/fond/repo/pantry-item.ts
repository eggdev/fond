import * as Crud from '@repo/fond/contract/crud';
import type { UpdatePantryItemInput } from '@repo/fond/contract/crud';
import * as Contract from '@repo/fond/contract/fond';
import type { PantryItem } from '@repo/fond/contract/fond';
import * as RepoSchema from '@repo/fond/repo/schema';
import type { PantryItemRow } from '@repo/fond/repo/schema';
import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import { Effect, Schema } from 'effect';

const decodePantryRows = Schema.decodeUnknownEffect(Schema.Array(RepoSchema.PantryItemDbRow));

function fromDbRow(row: RepoSchema.PantryItemDbRow): PantryItemRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    spaceId: row.space_id,
    itemId: row.item_id,
    displayName: row.display_name,
    rawInput: row.raw_input,
    storage: row.storage,
    amount: row.amount,
    unit: row.unit,
    level: row.level,
    matchStatus: row.match_status,
    suggestedItemId: row.suggested_item_id,
    suggestedName: row.suggested_name,
    confidence: row.confidence,
    addedBy: row.added_by,
    useBy: row.use_by,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

/** The public record of a row. The table shape stays inside this package. */
export function toRecord(row: PantryItemRow): PantryItem {
  return {
    id: row.id,
    spaceId: row.spaceId,
    itemId: row.itemId,
    displayName: row.displayName,
    rawInput: row.rawInput,
    storage: row.storage,
    amount: row.amount,
    unit: row.unit,
    level: row.level,
    matchStatus: row.matchStatus,
    suggestedItemId: row.suggestedItemId,
    suggestedName: row.suggestedName,
    confidence: row.confidence,
    addedBy: row.addedBy,
    useBy: row.useBy,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** The row of a record, in one organization. */
export function toRow(record: PantryItem, organizationId: string): PantryItemRow {
  return {
    id: record.id,
    organizationId,
    spaceId: record.spaceId,
    itemId: record.itemId,
    displayName: record.displayName,
    rawInput: record.rawInput,
    storage: record.storage,
    amount: record.amount,
    unit: record.unit,
    level: record.level,
    matchStatus: record.matchStatus,
    suggestedItemId: record.suggestedItemId ?? null,
    suggestedName: record.suggestedName ?? null,
    confidence: record.confidence ?? null,
    addedBy: record.addedBy,
    useBy: record.useBy ?? null,
    createdAt: new Date(record.createdAt),
    updatedAt: new Date(record.updatedAt),
  };
}

/** The change that writes a row to each client of its sync groups. */
export function toChange(row: PantryItemRow) {
  return Change.upsertChange(Contract.pantryItemRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findPantryItem(db: SqlDatabase, organizationId: string, id: string) {
  return db`
    SELECT id, organization_id, space_id, item_id, display_name, raw_input,
           storage, amount, unit, level, match_status, suggested_item_id,
           suggested_name, confidence, added_by, use_by, created_at, updated_at
    FROM pantry_item
    WHERE id = ${id} AND organization_id = ${organizationId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodePantryRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function listPantryItems(db: SqlDatabase, organizationId: string, spaceId?: string) {
  const query =
    spaceId === undefined
      ? db`
          SELECT id, organization_id, space_id, item_id, display_name, raw_input,
                 storage, amount, unit, level, match_status, suggested_item_id,
                 suggested_name, confidence, added_by, use_by, created_at, updated_at
          FROM pantry_item
          WHERE organization_id = ${organizationId}
          ORDER BY created_at DESC
        `
      : db`
          SELECT id, organization_id, space_id, item_id, display_name, raw_input,
                 storage, amount, unit, level, match_status, suggested_item_id,
                 suggested_name, confidence, added_by, use_by, created_at, updated_at
          FROM pantry_item
          WHERE organization_id = ${organizationId} AND space_id = ${spaceId}
          ORDER BY created_at DESC
        `;
  return query.pipe(
    Effect.flatMap(decodePantryRows),
    Effect.map((rows) => rows.map(fromDbRow)),
  );
}

export function insertPantryItem(db: SqlDatabase, row: PantryItemRow) {
  return db`
    INSERT INTO pantry_item (
      id, organization_id, space_id, item_id, display_name, raw_input,
      storage, amount, unit, level, match_status, suggested_item_id,
      suggested_name, confidence, added_by, use_by, created_at, updated_at
    )
    VALUES (
      ${row.id}, ${row.organizationId}, ${row.spaceId}, ${row.itemId},
      ${row.displayName}, ${row.rawInput}, ${row.storage}, ${row.amount},
      ${row.unit}, ${row.level}, ${row.matchStatus}, ${row.suggestedItemId},
      ${row.suggestedName}, ${row.confidence}, ${row.addedBy}, ${row.useBy},
      ${row.createdAt.getTime()}, ${row.updatedAt.getTime()}
    )
    RETURNING id, organization_id, space_id, item_id, display_name, raw_input,
              storage, amount, unit, level, match_status, suggested_item_id,
              suggested_name, confidence, added_by, use_by, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodePantryRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('pantry_item')),
  );
}

export function updatePantryItem(
  db: SqlDatabase,
  row: PantryItemRow,
  input: UpdatePantryItemInput,
  at: Date,
) {
  const edited = Crud.updatedPantryItem(toRecord(row), { ...input, at: at.toISOString() });
  return db`
    UPDATE pantry_item
    SET item_id = ${edited.itemId},
        display_name = ${edited.displayName},
        storage = ${edited.storage},
        amount = ${edited.amount},
        unit = ${edited.unit},
        level = ${edited.level},
        match_status = ${edited.matchStatus},
        suggested_item_id = ${edited.suggestedItemId ?? null},
        suggested_name = ${edited.suggestedName ?? null},
        confidence = ${edited.confidence ?? null},
        use_by = ${edited.useBy ?? null},
        updated_at = ${new Date(edited.updatedAt).getTime()}
    WHERE id = ${row.id} AND organization_id = ${row.organizationId}
    RETURNING id, organization_id, space_id, item_id, display_name, raw_input,
              storage, amount, unit, level, match_status, suggested_item_id,
              suggested_name, confidence, added_by, use_by, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodePantryRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('pantry_item')),
  );
}

export function removePantryItem(db: SqlDatabase, row: PantryItemRow) {
  return db`
    DELETE FROM pantry_item
    WHERE id = ${row.id} AND organization_id = ${row.organizationId}
    RETURNING id, organization_id, space_id, item_id, display_name, raw_input,
              storage, amount, unit, level, match_status, suggested_item_id,
              suggested_name, confidence, added_by, use_by, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodePantryRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('pantry_item')),
  );
}
