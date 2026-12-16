import * as Crud from '@repo/fond/contract/crud';
import type { UpdateMealLogInput } from '@repo/fond/contract/crud';
import * as Contract from '@repo/fond/contract/fond';
import type { MealLog } from '@repo/fond/contract/fond';
import * as RepoSchema from '@repo/fond/repo/schema';
import type { MealLogRow } from '@repo/fond/repo/schema';
import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import { Effect, Schema } from 'effect';

const decodeMealLogRows = Schema.decodeUnknownEffect(Schema.Array(RepoSchema.MealLogDbRow));

function fromDbRow(row: RepoSchema.MealLogDbRow): MealLogRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    spaceId: row.space_id,
    profileId: row.profile_id,
    date: row.date,
    mealSlot: row.meal_slot,
    title: row.title,
    notes: row.notes,
    kcal: row.kcal,
    proteinG: row.protein_g,
    carbsG: row.carbs_g,
    fatG: row.fat_g,
    source: row.source,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export function toRecord(row: MealLogRow): MealLog {
  return {
    id: row.id,
    spaceId: row.spaceId,
    profileId: row.profileId,
    date: row.date,
    mealSlot: row.mealSlot,
    title: row.title,
    notes: row.notes,
    kcal: row.kcal,
    proteinG: row.proteinG,
    carbsG: row.carbsG,
    fatG: row.fatG,
    source: row.source,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toRow(record: MealLog, organizationId: string): MealLogRow {
  return {
    id: record.id,
    organizationId,
    spaceId: record.spaceId,
    profileId: record.profileId,
    date: record.date,
    mealSlot: record.mealSlot,
    title: record.title,
    notes: record.notes,
    kcal: record.kcal,
    proteinG: record.proteinG,
    carbsG: record.carbsG,
    fatG: record.fatG,
    source: record.source,
    createdAt: new Date(record.createdAt),
    updatedAt: new Date(record.updatedAt),
  };
}

export function toChange(row: MealLogRow) {
  return Change.upsertChange(Contract.mealLogRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function toDeleteChange(row: MealLogRow) {
  return Change.deleteChange(Contract.mealLogRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findMealLog(db: SqlDatabase, organizationId: string, id: string) {
  return db`
    SELECT id, organization_id, space_id, profile_id, date, meal_slot, title,
           notes, kcal, protein_g, carbs_g, fat_g, source, created_at, updated_at
    FROM meal_log
    WHERE id = ${id} AND organization_id = ${organizationId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeMealLogRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function listMealLogs(db: SqlDatabase, organizationId: string, spaceId?: string) {
  const query =
    spaceId === undefined
      ? db`
          SELECT id, organization_id, space_id, profile_id, date, meal_slot, title,
                 notes, kcal, protein_g, carbs_g, fat_g, source, created_at, updated_at
          FROM meal_log
          WHERE organization_id = ${organizationId}
          ORDER BY date DESC, created_at DESC
        `
      : db`
          SELECT id, organization_id, space_id, profile_id, date, meal_slot, title,
                 notes, kcal, protein_g, carbs_g, fat_g, source, created_at, updated_at
          FROM meal_log
          WHERE organization_id = ${organizationId} AND space_id = ${spaceId}
          ORDER BY date DESC, created_at DESC
        `;
  return query.pipe(
    Effect.flatMap(decodeMealLogRows),
    Effect.map((rows) => rows.map(fromDbRow)),
  );
}

export function insertMealLog(db: SqlDatabase, row: MealLogRow) {
  return db`
    INSERT INTO meal_log (
      id, organization_id, space_id, profile_id, date, meal_slot, title,
      notes, kcal, protein_g, carbs_g, fat_g, source, created_at, updated_at
    )
    VALUES (
      ${row.id}, ${row.organizationId}, ${row.spaceId}, ${row.profileId},
      ${row.date}, ${row.mealSlot}, ${row.title}, ${row.notes},
      ${row.kcal}, ${row.proteinG}, ${row.carbsG}, ${row.fatG},
      ${row.source}, ${row.createdAt.getTime()}, ${row.updatedAt.getTime()}
    )
    RETURNING id, organization_id, space_id, profile_id, date, meal_slot, title,
              notes, kcal, protein_g, carbs_g, fat_g, source, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodeMealLogRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('meal_log')),
  );
}

export function deleteMealLog(db: SqlDatabase, row: MealLogRow) {
  return db`
    DELETE FROM meal_log
    WHERE id = ${row.id} AND organization_id = ${row.organizationId}
    RETURNING id, organization_id, space_id, profile_id, date, meal_slot, title,
              notes, kcal, protein_g, carbs_g, fat_g, source, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodeMealLogRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('meal_log')),
  );
}

export function updateMealLog(
  db: SqlDatabase,
  row: MealLogRow,
  input: UpdateMealLogInput,
  at: Date,
) {
  const edited = Crud.updatedMealLog(toRecord(row), { ...input, at: at.toISOString() });
  return db`
    UPDATE meal_log
    SET meal_slot = ${edited.mealSlot},
        title = ${edited.title},
        notes = ${edited.notes},
        kcal = ${edited.kcal},
        protein_g = ${edited.proteinG},
        carbs_g = ${edited.carbsG},
        fat_g = ${edited.fatG},
        updated_at = ${new Date(edited.updatedAt).getTime()}
    WHERE id = ${row.id} AND organization_id = ${row.organizationId}
    RETURNING id, organization_id, space_id, profile_id, date, meal_slot, title,
              notes, kcal, protein_g, carbs_g, fat_g, source, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodeMealLogRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('meal_log')),
  );
}
