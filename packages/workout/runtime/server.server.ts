import type { SqlDatabase } from '@repo/sync/service/database';
import { migratePackage } from '@repo/sync/service/migrations';
import * as ServerPackage from '@repo/sync/service/server-package.server';
import { completeWorkoutServer } from '@repo/workout/commands/complete-workout.server';
import { saveEquipmentServer } from '@repo/workout/commands/save-equipment.server';
import { saveQueuedWorkoutServer } from '@repo/workout/commands/save-queued-workout.server';
import { saveStreakServer } from '@repo/workout/commands/save-streak.server';
import { syncLivePlaybackServer } from '@repo/workout/commands/sync-live-playback.server';
import * as Contract from '@repo/workout/contract/workout';
import * as WorkoutRoutes from '@repo/workout/runtime/routes.server';

/** Runs the SQL migrations of the workout tables. */
export function migrateWorkout(db: SqlDatabase) {
  return migratePackage(db, 'workout', new URL('../repo/migrations', import.meta.url));
}

/**
 * The server half of the workout package: the server change of each command, its
 * HTTP routes and its migrations.
 */
export const workoutServer = ServerPackage.serverPackage(Contract.workoutContract, {
  changes: [
    saveEquipmentServer,
    saveQueuedWorkoutServer,
    completeWorkoutServer,
    saveStreakServer,
    syncLivePlaybackServer,
  ],
  jobs: [],
  routes: WorkoutRoutes.workoutRoutes,
  migrate: migrateWorkout,
});
