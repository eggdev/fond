import * as PersonalContract from '@repo/fond/contract/personal';
import type { PersonalWorkoutSession } from '@repo/fond/contract/personal';
import * as RepoSchema from '@repo/fond/repo/schema';
import type { PersonalWorkoutSessionRow } from '@repo/fond/repo/schema';
import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import { Effect, Schema } from 'effect';

const decodeWorkoutRows = Schema.decodeUnknownEffect(
  Schema.Array(RepoSchema.PersonalWorkoutSessionDbRow),
);

function fromDbRow(row: RepoSchema.PersonalWorkoutSessionDbRow): PersonalWorkoutSessionRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    userId: row.user_id,
    date: row.date,
    programId: row.program_id,
    dayKey: row.day_key,
    title: row.title,
    durationMinutes: row.duration_minutes,
    activeKcal: row.active_kcal,
    setsJson: row.sets_json,
    completedAt: row.completed_at,
    exportedToHealth: row.exported_to_health === 1,
    updatedAt: new Date(row.updated_at),
  };
}

export function toRecord(row: PersonalWorkoutSessionRow): PersonalWorkoutSession {
  return {
    id: row.id,
    userId: row.userId,
    date: row.date,
    programId: row.programId,
    dayKey: row.dayKey,
    title: row.title,
    durationMinutes: row.durationMinutes,
    activeKcal: row.activeKcal,
    setsJson: row.setsJson,
    completedAt: row.completedAt,
    exportedToHealth: row.exportedToHealth,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toRow(
  record: PersonalWorkoutSession,
  organizationId: string,
): PersonalWorkoutSessionRow {
  return {
    id: record.id,
    organizationId,
    userId: record.userId,
    date: record.date,
    programId: record.programId,
    dayKey: record.dayKey,
    title: record.title,
    durationMinutes: record.durationMinutes,
    activeKcal: record.activeKcal ?? null,
    setsJson: record.setsJson,
    completedAt: record.completedAt,
    exportedToHealth: record.exportedToHealth,
    updatedAt: new Date(record.updatedAt),
  };
}

export function toChange(row: PersonalWorkoutSessionRow) {
  return Change.upsertChange(PersonalContract.personalWorkoutSessionRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findPersonalWorkout(
  db: SqlDatabase,
  organizationId: string,
  userId: string,
  id: string,
) {
  return db`
    SELECT id, organization_id, user_id, date, program_id, day_key, title,
           duration_minutes, active_kcal, sets_json, completed_at,
           exported_to_health, updated_at
    FROM personal_workout_session
    WHERE id = ${id} AND organization_id = ${organizationId} AND user_id = ${userId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeWorkoutRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function listPersonalWorkouts(db: SqlDatabase, organizationId: string, userId: string) {
  return db`
    SELECT id, organization_id, user_id, date, program_id, day_key, title,
           duration_minutes, active_kcal, sets_json, completed_at,
           exported_to_health, updated_at
    FROM personal_workout_session
    WHERE organization_id = ${organizationId} AND user_id = ${userId}
    ORDER BY date DESC, updated_at DESC
  `.pipe(
    Effect.flatMap(decodeWorkoutRows),
    Effect.map((rows) => rows.map(fromDbRow)),
  );
}

export function insertPersonalWorkout(db: SqlDatabase, row: PersonalWorkoutSessionRow) {
  return db`
    INSERT INTO personal_workout_session (
      id, organization_id, user_id, date, program_id, day_key, title,
      duration_minutes, active_kcal, sets_json, completed_at,
      exported_to_health, updated_at
    )
    VALUES (
      ${row.id}, ${row.organizationId}, ${row.userId}, ${row.date},
      ${row.programId}, ${row.dayKey}, ${row.title}, ${row.durationMinutes},
      ${row.activeKcal}, ${row.setsJson}, ${row.completedAt},
      ${row.exportedToHealth ? 1 : 0}, ${row.updatedAt.getTime()}
    )
    RETURNING id, organization_id, user_id, date, program_id, day_key, title,
              duration_minutes, active_kcal, sets_json, completed_at,
              exported_to_health, updated_at
  `.pipe(
    Effect.flatMap(decodeWorkoutRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('personal_workout_session')),
  );
}
