import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import * as Contract from '@repo/workout/contract/workout';
import type { WorkoutSession } from '@repo/workout/contract/workout';
import * as RepoSchema from '@repo/workout/repo/schema';
import type { WorkoutSessionDbRow, WorkoutSessionRow } from '@repo/workout/repo/schema';
import { Effect, Schema } from 'effect';

const decodeRows = Schema.decodeUnknownEffect(Schema.Array(RepoSchema.WorkoutSessionDbRow));

function fromDbRow(row: WorkoutSessionDbRow): WorkoutSessionRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    userId: row.user_id,
    date: row.date,
    archetype: row.archetype,
    title: row.title,
    durationMinutes: row.duration_minutes,
    shortened: row.shortened !== 0,
    planJson: row.plan_json,
    completedAt: new Date(row.completed_at),
    exportedToHealth: row.exported_to_health !== 0,
    updatedAt: new Date(row.updated_at),
  };
}

export function toRecord(row: WorkoutSessionRow): WorkoutSession {
  return {
    id: row.id,
    userId: row.userId,
    date: row.date,
    archetype: row.archetype,
    title: row.title,
    durationMinutes: row.durationMinutes,
    shortened: row.shortened,
    planJson: row.planJson,
    completedAt: row.completedAt.toISOString(),
    exportedToHealth: row.exportedToHealth,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toRow(record: WorkoutSession, organizationId: string): WorkoutSessionRow {
  return {
    id: record.id,
    organizationId,
    userId: record.userId,
    date: record.date,
    archetype: record.archetype,
    title: record.title,
    durationMinutes: record.durationMinutes,
    shortened: record.shortened,
    planJson: record.planJson,
    completedAt: new Date(record.completedAt),
    exportedToHealth: record.exportedToHealth,
    updatedAt: new Date(record.updatedAt),
  };
}

export function toChange(row: WorkoutSessionRow) {
  return Change.upsertChange(Contract.workoutSessionRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findWorkoutSession(db: SqlDatabase, organizationId: string, id: string) {
  return db`
    SELECT id, organization_id, user_id, date, archetype, title, duration_minutes,
           shortened, plan_json, completed_at, exported_to_health, updated_at
    FROM workout_session
    WHERE id = ${id} AND organization_id = ${organizationId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function upsertWorkoutSession(db: SqlDatabase, row: WorkoutSessionRow) {
  return db`
    INSERT INTO workout_session (
      id, organization_id, user_id, date, archetype, title, duration_minutes,
      shortened, plan_json, completed_at, exported_to_health, updated_at
    )
    VALUES (
      ${row.id},
      ${row.organizationId},
      ${row.userId},
      ${row.date},
      ${row.archetype},
      ${row.title},
      ${row.durationMinutes},
      ${row.shortened ? 1 : 0},
      ${row.planJson},
      ${row.completedAt.getTime()},
      ${row.exportedToHealth ? 1 : 0},
      ${row.updatedAt.getTime()}
    )
    ON CONFLICT (id) DO UPDATE SET
      date = excluded.date,
      archetype = excluded.archetype,
      title = excluded.title,
      duration_minutes = excluded.duration_minutes,
      shortened = excluded.shortened,
      plan_json = excluded.plan_json,
      completed_at = excluded.completed_at,
      exported_to_health = excluded.exported_to_health,
      updated_at = excluded.updated_at
    RETURNING id, organization_id, user_id, date, archetype, title, duration_minutes,
              shortened, plan_json, completed_at, exported_to_health, updated_at
  `.pipe(
    Effect.flatMap(decodeRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('workout_session')),
  );
}
