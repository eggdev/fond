import * as Define from '@repo/sync/contract/define';
import { completeWorkoutLocal } from '@repo/workout/commands/complete-workout';
import { saveEquipmentLocal } from '@repo/workout/commands/save-equipment';
import { saveQueuedWorkoutLocal } from '@repo/workout/commands/save-queued-workout';
import { saveStreakLocal } from '@repo/workout/commands/save-streak';
import { syncLivePlaybackLocal } from '@repo/workout/commands/sync-live-playback';
import * as Contract from '@repo/workout/contract/workout';

/**
 * The client half of the workout package: its contract and the local change of
 * each command that shows at once.
 */
export const workoutClient = Define.clientPackage(Contract.workoutContract, [
  saveEquipmentLocal,
  saveQueuedWorkoutLocal,
  completeWorkoutLocal,
  saveStreakLocal,
  syncLivePlaybackLocal,
]);
