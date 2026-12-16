import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import * as Contract from '@repo/workout/contract/workout';
import type { LivePlayback } from '@repo/workout/contract/workout';
import * as RepoSchema from '@repo/workout/repo/schema';
import type { LivePlaybackDbRow, LivePlaybackRow } from '@repo/workout/repo/schema';
import { Effect, Schema } from 'effect';

const decodeRows = Schema.decodeUnknownEffect(Schema.Array(RepoSchema.LivePlaybackDbRow));

function fromDbRow(row: LivePlaybackDbRow): LivePlaybackRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    spaceId: row.space_id,
    activeUserId: row.active_user_id,
    queuedWorkoutId: row.queued_workout_id,
    status: row.status,
    stepIndex: row.step_index,
    stateJson: row.state_json,
    controllerDevice: row.controller_device,
    updatedAt: new Date(row.updated_at),
  };
}

export function toRecord(row: LivePlaybackRow): LivePlayback {
  return {
    id: row.id,
    spaceId: row.spaceId,
    activeUserId: row.activeUserId,
    queuedWorkoutId: row.queuedWorkoutId,
    status: row.status,
    stepIndex: row.stepIndex,
    stateJson: row.stateJson,
    controllerDevice: row.controllerDevice,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toRow(record: LivePlayback, organizationId: string): LivePlaybackRow {
  return {
    id: record.id,
    organizationId,
    spaceId: record.spaceId,
    activeUserId: record.activeUserId,
    queuedWorkoutId: record.queuedWorkoutId,
    status: record.status,
    stepIndex: record.stepIndex,
    stateJson: record.stateJson,
    controllerDevice: record.controllerDevice,
    updatedAt: new Date(record.updatedAt),
  };
}

export function toChange(row: LivePlaybackRow) {
  return Change.upsertChange(Contract.livePlaybackRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findLivePlayback(db: SqlDatabase, organizationId: string, id: string) {
  return db`
    SELECT id, organization_id, space_id, active_user_id, queued_workout_id,
           status, step_index, state_json, controller_device, updated_at
    FROM live_playback
    WHERE id = ${id} AND organization_id = ${organizationId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function upsertLivePlayback(db: SqlDatabase, row: LivePlaybackRow) {
  return db`
    INSERT INTO live_playback (
      id, organization_id, space_id, active_user_id, queued_workout_id,
      status, step_index, state_json, controller_device, updated_at
    )
    VALUES (
      ${row.id},
      ${row.organizationId},
      ${row.spaceId},
      ${row.activeUserId},
      ${row.queuedWorkoutId},
      ${row.status},
      ${row.stepIndex},
      ${row.stateJson},
      ${row.controllerDevice},
      ${row.updatedAt.getTime()}
    )
    ON CONFLICT (id) DO UPDATE SET
      space_id = excluded.space_id,
      active_user_id = excluded.active_user_id,
      queued_workout_id = excluded.queued_workout_id,
      status = excluded.status,
      step_index = excluded.step_index,
      state_json = excluded.state_json,
      controller_device = excluded.controller_device,
      updated_at = excluded.updated_at
    RETURNING id, organization_id, space_id, active_user_id, queued_workout_id,
              status, step_index, state_json, controller_device, updated_at
  `.pipe(
    Effect.flatMap(decodeRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('live_playback')),
  );
}
