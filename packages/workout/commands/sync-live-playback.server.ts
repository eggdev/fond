import * as Access from '@repo/access/contract/access';
import { serverChange } from '@repo/sync/commands/server-change.server';
import * as Contract from '@repo/workout/contract/workout';
import * as LivePlaybackRepo from '@repo/workout/repo/live-playback';
import { Clock, Effect } from 'effect';

export const syncLivePlaybackServer = serverChange(Contract.syncLivePlayback, {
  group: (input) => Effect.succeed(Access.spaceGroup.of(input.spaceId)),
  run: (input, { db, actor }) =>
    Effect.gen(function* () {
      const now = new Date(yield* Clock.currentTimeMillis);
      const saved = yield* LivePlaybackRepo.upsertLivePlayback(db, {
        id: input.id,
        organizationId: actor.organizationId,
        spaceId: input.spaceId,
        activeUserId: input.activeUserId,
        queuedWorkoutId: input.queuedWorkoutId,
        status: input.status,
        stepIndex: Math.max(0, input.stepIndex),
        stateJson: input.stateJson,
        controllerDevice: input.controllerDevice,
        updatedAt: now,
      });
      return [LivePlaybackRepo.toChange(saved)];
    }),
});
