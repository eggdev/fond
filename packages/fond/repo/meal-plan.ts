import * as PersonalContract from '@repo/fond/contract/personal';
import type { MealPlanSlot } from '@repo/fond/contract/personal';
import * as RepoSchema from '@repo/fond/repo/schema';
import type { MealPlanSlotRow } from '@repo/fond/repo/schema';
import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import { Effect, Schema } from 'effect';

const decodeSlotRows = Schema.decodeUnknownEffect(Schema.Array(RepoSchema.MealPlanSlotDbRow));

function fromDbRow(row: RepoSchema.MealPlanSlotDbRow): MealPlanSlotRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    spaceId: row.space_id,
    weekOf: row.week_of,
    dayKey: row.day_key,
    mealSlot: row.meal_slot,
    recipeId: row.recipe_id,
    servings: row.servings,
    assignedBy: row.assigned_by,
    updatedAt: new Date(row.updated_at),
  };
}

export function toRecord(row: MealPlanSlotRow): MealPlanSlot {
  return {
    id: row.id,
    spaceId: row.spaceId,
    weekOf: row.weekOf,
    dayKey: row.dayKey,
    mealSlot: row.mealSlot,
    recipeId: row.recipeId,
    servings: row.servings,
    assignedBy: row.assignedBy,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toRow(record: MealPlanSlot, organizationId: string): MealPlanSlotRow {
  return {
    id: record.id,
    organizationId,
    spaceId: record.spaceId,
    weekOf: record.weekOf,
    dayKey: record.dayKey,
    mealSlot: record.mealSlot,
    recipeId: record.recipeId,
    servings: record.servings,
    assignedBy: record.assignedBy,
    updatedAt: new Date(record.updatedAt),
  };
}

export function toChange(row: MealPlanSlotRow) {
  return Change.upsertChange(PersonalContract.mealPlanSlotRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function toDeleteChange(row: MealPlanSlotRow) {
  return Change.deleteChange(PersonalContract.mealPlanSlotRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findMealPlanSlot(db: SqlDatabase, organizationId: string, id: string) {
  return db`
    SELECT id, organization_id, space_id, week_of, day_key, meal_slot,
           recipe_id, servings, assigned_by, updated_at
    FROM meal_plan_slot
    WHERE id = ${id} AND organization_id = ${organizationId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeSlotRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function listMealPlanSlots(db: SqlDatabase, organizationId: string, spaceId?: string) {
  const query =
    spaceId === undefined
      ? db`
          SELECT id, organization_id, space_id, week_of, day_key, meal_slot,
                 recipe_id, servings, assigned_by, updated_at
          FROM meal_plan_slot
          WHERE organization_id = ${organizationId}
          ORDER BY week_of DESC, day_key ASC
        `
      : db`
          SELECT id, organization_id, space_id, week_of, day_key, meal_slot,
                 recipe_id, servings, assigned_by, updated_at
          FROM meal_plan_slot
          WHERE organization_id = ${organizationId} AND space_id = ${spaceId}
          ORDER BY week_of DESC, day_key ASC
        `;
  return query.pipe(
    Effect.flatMap(decodeSlotRows),
    Effect.map((rows) => rows.map(fromDbRow)),
  );
}

export function upsertMealPlanSlot(db: SqlDatabase, row: MealPlanSlotRow) {
  return db`
    INSERT INTO meal_plan_slot (
      id, organization_id, space_id, week_of, day_key, meal_slot,
      recipe_id, servings, assigned_by, updated_at
    )
    VALUES (
      ${row.id}, ${row.organizationId}, ${row.spaceId}, ${row.weekOf},
      ${row.dayKey}, ${row.mealSlot}, ${row.recipeId}, ${row.servings},
      ${row.assignedBy}, ${row.updatedAt.getTime()}
    )
    ON CONFLICT(organization_id, id) DO UPDATE SET
      week_of = excluded.week_of,
      day_key = excluded.day_key,
      meal_slot = excluded.meal_slot,
      recipe_id = excluded.recipe_id,
      servings = excluded.servings,
      assigned_by = excluded.assigned_by,
      updated_at = excluded.updated_at
    RETURNING id, organization_id, space_id, week_of, day_key, meal_slot,
              recipe_id, servings, assigned_by, updated_at
  `.pipe(
    Effect.flatMap(decodeSlotRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('meal_plan_slot')),
  );
}

export function deleteMealPlanSlot(db: SqlDatabase, row: MealPlanSlotRow) {
  return db`
    DELETE FROM meal_plan_slot
    WHERE id = ${row.id} AND organization_id = ${row.organizationId}
    RETURNING id, organization_id, space_id, week_of, day_key, meal_slot,
              recipe_id, servings, assigned_by, updated_at
  `.pipe(
    Effect.flatMap(decodeSlotRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('meal_plan_slot')),
  );
}
