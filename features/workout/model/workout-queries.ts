import * as Helpers from '@features/workout/model/workout-helpers';
import * as Access from '@repo/access/contract/access';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import type {
  HouseholdEquipmentRecord,
  LivePlayback,
  QueuedWorkout,
  StreakLedgerRecord,
  WorkoutSession,
} from '@repo/workout/contract/workout';
import type { Layer } from 'effect';
import { Effect, Schema } from 'effect';
import { Query } from 'effect/ui';

export const SwapSummarySchema = Schema.Struct({
  originalExerciseId: Schema.String,
  replacementExerciseId: Schema.NullOr(Schema.String),
  reason: Schema.String,
});
export type SwapSummary = typeof SwapSummarySchema.Type;

export const WorkoutSyncSnapshotSchema = Schema.Struct({
  userId: Schema.String,
  spaceId: Schema.String,
  pendingCount: Schema.Number,
  queuedWorkouts: Schema.Array(Schema.declare(Contract.queuedWorkoutRecord.is)),
  equipment: Schema.Array(Schema.declare(Contract.householdEquipmentRecord.is)),
  sessions: Schema.Array(Schema.declare(Contract.workoutSessionRecord.is)),
  streak: Schema.NullOr(Schema.declare(Contract.streakLedgerRecord.is)),
  livePlayback: Schema.NullOr(Schema.declare(Contract.livePlaybackRecord.is)),
});
export type WorkoutSyncSnapshot = typeof WorkoutSyncSnapshotSchema.Type;

export function readPoolSnapshot(pool: Client.SyncClient): WorkoutSyncSnapshot {
  const actor = pool.actorKey();
  const userId = Helpers.parseActorUserId(actor);
  const spaceIds = pool.ids(Access.spaceRecord, { by: 'name', direction: 'asc' });
  // The organization lists every space, including those the athlete cannot load.
  const spaceId =
    spaceIds.find((id) => pool.get(Access.membershipRecord, Access.membershipId(id, userId))) ??
    Access.generalSpaceId;

  const queuedIds = pool.ids(Contract.queuedWorkoutRecord, { by: 'date', direction: 'desc' });
  const queuedWorkouts: QueuedWorkout[] = [];
  for (const id of queuedIds) {
    const row = pool.get(Contract.queuedWorkoutRecord, id);
    if (row && row.userId === userId) {
      queuedWorkouts.push(row);
    }
  }

  const equipIds = pool.ids(Contract.householdEquipmentRecord, { by: 'item', direction: 'asc' });
  const equipment: HouseholdEquipmentRecord[] = [];
  for (const id of equipIds) {
    const row = pool.get(Contract.householdEquipmentRecord, id);
    if (row && row.spaceId === spaceId) {
      equipment.push(row);
    }
  }

  const sessionIds = pool.ids(Contract.workoutSessionRecord, {
    by: 'completedAt',
    direction: 'desc',
  });
  const sessions: WorkoutSession[] = [];
  for (const id of sessionIds) {
    const row = pool.get(Contract.workoutSessionRecord, id);
    if (row && row.userId === userId) {
      sessions.push(row);
    }
  }

  const streakIds = pool.ids(Contract.streakLedgerRecord);
  let streak: StreakLedgerRecord | null = null;
  for (const id of streakIds) {
    const row = pool.get(Contract.streakLedgerRecord, id);
    if (row?.userId === userId) {
      streak = row;
    }
  }

  const liveIds = pool.ids(Contract.livePlaybackRecord, { by: 'updatedAt', direction: 'desc' });
  let livePlayback: LivePlayback | null = null;
  for (const id of liveIds) {
    const row = pool.get(Contract.livePlaybackRecord, id);
    if (row && (row.spaceId === spaceId || !actor)) {
      livePlayback = row;
      break;
    }
  }

  return {
    userId,
    spaceId,
    pendingCount: pool.pendingCount(),
    queuedWorkouts,
    equipment,
    sessions,
    streak,
    livePlayback,
  };
}

export class WorkoutSnapshotQuery extends Query.StreamService<WorkoutSnapshotQuery>()(
  'workout/WorkoutSnapshotQuery',
  {
    success: WorkoutSyncSnapshotSchema,
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<WorkoutSnapshotQuery, never, ClientSync> = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) => () =>
        Client.watchSnapshot(
          () => readPoolSnapshot(pool),
          (changed) => {
            const stopChange = pool.onChange(changed);
            const stopPending = pool.onPending(changed);
            return () => {
              stopChange();
              stopPending();
            };
          },
        ),
    ),
  );
}
