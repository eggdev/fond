import * as Crud from '@repo/fond/contract/crud';
import type { UpdateShoppingItemInput } from '@repo/fond/contract/crud';
import * as Contract from '@repo/fond/contract/fond';
import type { ShoppingListItem } from '@repo/fond/contract/fond';
import * as RepoSchema from '@repo/fond/repo/schema';
import type { ShoppingListItemRow } from '@repo/fond/repo/schema';
import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import { Effect, Schema } from 'effect';

const decodeShoppingRows = Schema.decodeUnknownEffect(
  Schema.Array(RepoSchema.ShoppingListItemDbRow),
);

function fromDbRow(row: RepoSchema.ShoppingListItemDbRow): ShoppingListItemRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    spaceId: row.space_id,
    name: row.name,
    quantity: row.quantity,
    aisle: row.aisle,
    checked: row.checked !== 0,
    note: row.note,
    addedBy: row.added_by,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export function toRecord(row: ShoppingListItemRow): ShoppingListItem {
  return {
    id: row.id,
    spaceId: row.spaceId,
    name: row.name,
    quantity: row.quantity,
    aisle: row.aisle,
    checked: row.checked,
    note: row.note,
    addedBy: row.addedBy,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toRow(record: ShoppingListItem, organizationId: string): ShoppingListItemRow {
  return {
    id: record.id,
    organizationId,
    spaceId: record.spaceId,
    name: record.name,
    quantity: record.quantity,
    aisle: record.aisle,
    checked: record.checked,
    note: record.note,
    addedBy: record.addedBy,
    createdAt: new Date(record.createdAt),
    updatedAt: new Date(record.updatedAt),
  };
}

export function toChange(row: ShoppingListItemRow) {
  return Change.upsertChange(Contract.shoppingListItemRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function toDeleteChange(row: ShoppingListItemRow) {
  return Change.deleteChange(Contract.shoppingListItemRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findShoppingItem(db: SqlDatabase, organizationId: string, id: string) {
  return db`
    SELECT id, organization_id, space_id, name, quantity, aisle, checked,
           note, added_by, created_at, updated_at
    FROM shopping_list_item
    WHERE id = ${id} AND organization_id = ${organizationId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeShoppingRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function listShoppingItems(db: SqlDatabase, organizationId: string, spaceId?: string) {
  const query =
    spaceId === undefined
      ? db`
          SELECT id, organization_id, space_id, name, quantity, aisle, checked,
                 note, added_by, created_at, updated_at
          FROM shopping_list_item
          WHERE organization_id = ${organizationId}
          ORDER BY checked ASC, created_at DESC
        `
      : db`
          SELECT id, organization_id, space_id, name, quantity, aisle, checked,
                 note, added_by, created_at, updated_at
          FROM shopping_list_item
          WHERE organization_id = ${organizationId} AND space_id = ${spaceId}
          ORDER BY checked ASC, created_at DESC
        `;
  return query.pipe(
    Effect.flatMap(decodeShoppingRows),
    Effect.map((rows) => rows.map(fromDbRow)),
  );
}

export function insertShoppingItem(db: SqlDatabase, row: ShoppingListItemRow) {
  return db`
    INSERT INTO shopping_list_item (
      id, organization_id, space_id, name, quantity, aisle, checked,
      note, added_by, created_at, updated_at
    )
    VALUES (
      ${row.id}, ${row.organizationId}, ${row.spaceId}, ${row.name},
      ${row.quantity}, ${row.aisle}, ${row.checked ? 1 : 0}, ${row.note},
      ${row.addedBy}, ${row.createdAt.getTime()}, ${row.updatedAt.getTime()}
    )
    RETURNING id, organization_id, space_id, name, quantity, aisle, checked,
              note, added_by, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodeShoppingRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('shopping_list_item')),
  );
}

export function updateShoppingItemChecked(
  db: SqlDatabase,
  row: ShoppingListItemRow,
  checked: boolean,
  at: Date,
) {
  return db`
    UPDATE shopping_list_item
    SET checked = ${checked ? 1 : 0},
        updated_at = ${at.getTime()}
    WHERE id = ${row.id} AND organization_id = ${row.organizationId}
    RETURNING id, organization_id, space_id, name, quantity, aisle, checked,
              note, added_by, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodeShoppingRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('shopping_list_item')),
  );
}

export function deleteShoppingItem(db: SqlDatabase, row: ShoppingListItemRow) {
  return db`
    DELETE FROM shopping_list_item
    WHERE id = ${row.id} AND organization_id = ${row.organizationId}
    RETURNING id, organization_id, space_id, name, quantity, aisle, checked,
              note, added_by, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodeShoppingRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('shopping_list_item')),
  );
}

export function updateShoppingItem(
  db: SqlDatabase,
  row: ShoppingListItemRow,
  input: UpdateShoppingItemInput,
  at: Date,
) {
  const edited = Crud.updatedShoppingItem(toRecord(row), { ...input, at: at.toISOString() });
  return db`
    UPDATE shopping_list_item
    SET name = ${edited.name},
        quantity = ${edited.quantity},
        aisle = ${edited.aisle},
        note = ${edited.note},
        updated_at = ${new Date(edited.updatedAt).getTime()}
    WHERE id = ${row.id} AND organization_id = ${row.organizationId}
    RETURNING id, organization_id, space_id, name, quantity, aisle, checked,
              note, added_by, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodeShoppingRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('shopping_list_item')),
  );
}
