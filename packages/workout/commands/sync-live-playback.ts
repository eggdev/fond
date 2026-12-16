import * as ContractCommand from '@repo/sync/contract/command';
import * as Contract from '@repo/workout/contract/workout';

export const syncLivePlaybackLocal = ContractCommand.localChange(
  Contract.syncLivePlayback,
  (draft, input) => {
    draft.put(Contract.livePlaybackRecord, {
      id: input.id,
      spaceId: input.spaceId,
      activeUserId: input.activeUserId,
      queuedWorkoutId: input.queuedWorkoutId,
      status: input.status,
      stepIndex: input.stepIndex,
      stateJson: input.stateJson,
      controllerDevice: input.controllerDevice,
      updatedAt: input.at,
    });
  },
);
