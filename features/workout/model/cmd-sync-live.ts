import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import type { Layer } from 'effect';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

export class SyncLivePlaybackCommand extends Command.Service<SyncLivePlaybackCommand>()(
  'workout/SyncLivePlaybackCommand',
  {
    args: {
      queuedWorkoutId: Schema.String,
      status: Schema.Literals(['ready', 'playing', 'paused', 'finished']),
      stepIndex: Schema.Int,
      stateJson: Schema.String,
      controllerDevice: Schema.Literals(['phone', 'peloton', 'tablet', 'web']),
    },
    success: Schema.Boolean,
    mode: 'queue',
  },
) {
  static readonly layer: Layer.Layer<SyncLivePlaybackCommand, never, ClientSync> = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) => (args) =>
        Effect.sync(() => {
          const snapshot = Queries.readPoolSnapshot(pool);
          pool.run(Contract.syncLivePlayback, {
            id: snapshot.livePlayback?.id ?? `live-${snapshot.spaceId}`,
            spaceId: snapshot.spaceId,
            activeUserId: snapshot.userId,
            queuedWorkoutId: args.queuedWorkoutId,
            status: args.status,
            stepIndex: Math.max(0, args.stepIndex),
            stateJson: args.stateJson,
            controllerDevice: args.controllerDevice,
          });
          return true;
        }),
    ),
  );
}
