import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import * as Contract from '@repo/workout/contract/workout';
import type { QueuedWorkout } from '@repo/workout/contract/workout';
import * as RepoSchema from '@repo/workout/repo/schema';
import type { QueuedWorkoutDbRow, QueuedWorkoutRow } from '@repo/workout/repo/schema';
import { Effect, Schema } from 'effect';

const decodeRows = Schema.decodeUnknownEffect(Schema.Array(RepoSchema.QueuedWorkoutDbRow));

function fromDbRow(row: QueuedWorkoutDbRow): QueuedWorkoutRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    userId: row.user_id,
    date: row.date,
    archetype: row.archetype,
    title: row.title,
    durationMinutes: row.duration_minutes,
    status: row.status,
    shortened: row.shortened !== 0,
    planJson: row.plan_json,
    constraintsJson: row.constraints_json,
    updatedAt: new Date(row.updated_at),
  };
}

export function toRecord(row: QueuedWorkoutRow): QueuedWorkout {
  return {
    id: row.id,
    userId: row.userId,
    date: row.date,
    archetype: row.archetype,
    title: row.title,
    durationMinutes: row.durationMinutes,
    status: row.status,
    shortened: row.shortened,
    planJson: row.planJson,
    constraintsJson: row.constraintsJson,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toRow(record: QueuedWorkout, organizationId: string): QueuedWorkoutRow {
  return {
    id: record.id,
    organizationId,
    userId: record.userId,
    date: record.date,
    archetype: record.archetype,
    title: record.title,
    durationMinutes: record.durationMinutes,
    status: record.status,
    shortened: record.shortened,
    planJson: record.planJson,
    constraintsJson: record.constraintsJson,
    updatedAt: new Date(record.updatedAt),
  };
}

export function toChange(row: QueuedWorkoutRow) {
  return Change.upsertChange(Contract.queuedWorkoutRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findQueuedWorkout(db: SqlDatabase, organizationId: string, id: string) {
  return db`
    SELECT id, organization_id, user_id, date, archetype, title, duration_minutes,
           status, shortened, plan_json, constraints_json, updated_at
    FROM queued_workout
    WHERE id = ${id} AND organization_id = ${organizationId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function listQueuedWorkouts(db: SqlDatabase, organizationId: string, userId: string) {
  return db`
    SELECT id, organization_id, user_id, date, archetype, title, duration_minutes,
           status, shortened, plan_json, constraints_json, updated_at
    FROM queued_workout
    WHERE organization_id = ${organizationId} AND user_id = ${userId}
    ORDER BY date DESC
  `.pipe(
    Effect.flatMap(decodeRows),
    Effect.map((rows) => rows.map(fromDbRow)),
  );
}

export function upsertQueuedWorkout(db: SqlDatabase, row: QueuedWorkoutRow) {
  return db`
    INSERT INTO queued_workout (
      id, organization_id, user_id, date, archetype, title, duration_minutes,
      status, shortened, plan_json, constraints_json, updated_at
    )
    VALUES (
      ${row.id},
      ${row.organizationId},
      ${row.userId},
      ${row.date},
      ${row.archetype},
      ${row.title},
      ${row.durationMinutes},
      ${row.status},
      ${row.shortened ? 1 : 0},
      ${row.planJson},
      ${row.constraintsJson},
      ${row.updatedAt.getTime()}
    )
    ON CONFLICT (id) DO UPDATE SET
      date = excluded.date,
      archetype = excluded.archetype,
      title = excluded.title,
      duration_minutes = excluded.duration_minutes,
      status = excluded.status,
      shortened = excluded.shortened,
      plan_json = excluded.plan_json,
      constraints_json = excluded.constraints_json,
      updated_at = excluded.updated_at
    RETURNING id, organization_id, user_id, date, archetype, title, duration_minutes,
              status, shortened, plan_json, constraints_json, updated_at
  `.pipe(
    Effect.flatMap(decodeRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('queued_workout')),
  );
}
