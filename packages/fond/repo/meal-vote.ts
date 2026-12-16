import * as Contract from '@repo/fond/contract/fond';
import type { MealVote } from '@repo/fond/contract/fond';
import * as RepoSchema from '@repo/fond/repo/schema';
import type { MealVoteRow } from '@repo/fond/repo/schema';
import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import { Effect, Schema } from 'effect';

const decodeVoteRows = Schema.decodeUnknownEffect(Schema.Array(RepoSchema.MealVoteDbRow));

function fromDbRow(row: RepoSchema.MealVoteDbRow): MealVoteRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    spaceId: row.space_id,
    weekOf: row.week_of,
    profileId: row.profile_id,
    recipeId: row.recipe_id,
    vote: row.vote,
    updatedAt: new Date(row.updated_at),
  };
}

export function toRecord(row: MealVoteRow): MealVote {
  return {
    id: row.id,
    spaceId: row.spaceId,
    weekOf: row.weekOf,
    profileId: row.profileId,
    recipeId: row.recipeId,
    vote: row.vote,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toRow(record: MealVote, organizationId: string): MealVoteRow {
  return {
    id: record.id,
    organizationId,
    spaceId: record.spaceId,
    weekOf: record.weekOf,
    profileId: record.profileId,
    recipeId: record.recipeId,
    vote: record.vote,
    updatedAt: new Date(record.updatedAt),
  };
}

export function toChange(row: MealVoteRow) {
  return Change.upsertChange(Contract.mealVoteRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function toDeleteChange(row: MealVoteRow) {
  return Change.deleteChange(Contract.mealVoteRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findMealVote(db: SqlDatabase, organizationId: string, id: string) {
  return db`
    SELECT id, organization_id, space_id, week_of, profile_id, recipe_id, vote, updated_at
    FROM meal_vote
    WHERE id = ${id} AND organization_id = ${organizationId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeVoteRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function listMealVotes(db: SqlDatabase, organizationId: string, spaceId?: string) {
  const query =
    spaceId === undefined
      ? db`
          SELECT id, organization_id, space_id, week_of, profile_id, recipe_id, vote, updated_at
          FROM meal_vote
          WHERE organization_id = ${organizationId}
          ORDER BY week_of DESC, updated_at DESC
        `
      : db`
          SELECT id, organization_id, space_id, week_of, profile_id, recipe_id, vote, updated_at
          FROM meal_vote
          WHERE organization_id = ${organizationId} AND space_id = ${spaceId}
          ORDER BY week_of DESC, updated_at DESC
        `;
  return query.pipe(
    Effect.flatMap(decodeVoteRows),
    Effect.map((rows) => rows.map(fromDbRow)),
  );
}

export function upsertMealVote(db: SqlDatabase, row: MealVoteRow) {
  return db`
    INSERT INTO meal_vote (
      id, organization_id, space_id, week_of, profile_id, recipe_id, vote, updated_at
    )
    VALUES (
      ${row.id}, ${row.organizationId}, ${row.spaceId}, ${row.weekOf},
      ${row.profileId}, ${row.recipeId}, ${row.vote}, ${row.updatedAt.getTime()}
    )
    ON CONFLICT(organization_id, id) DO UPDATE SET
      week_of = excluded.week_of,
      profile_id = excluded.profile_id,
      recipe_id = excluded.recipe_id,
      vote = excluded.vote,
      updated_at = excluded.updated_at
    RETURNING id, organization_id, space_id, week_of, profile_id, recipe_id, vote, updated_at
  `.pipe(
    Effect.flatMap(decodeVoteRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('meal_vote')),
  );
}

export function deleteMealVote(db: SqlDatabase, row: MealVoteRow) {
  return db`
    DELETE FROM meal_vote
    WHERE id = ${row.id} AND organization_id = ${row.organizationId}
    RETURNING id, organization_id, space_id, week_of, profile_id, recipe_id, vote, updated_at
  `.pipe(
    Effect.flatMap(decodeVoteRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('meal_vote')),
  );
}
