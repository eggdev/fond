import * as CmdSyncLive from '@features/workout/model/cmd-sync-live';
import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import type { Layer } from 'effect';
import { Clock, Effect, Stream } from 'effect';
import { Command } from 'effect/ui';

export class WatchLivePlaybackCommand extends Command.Service<WatchLivePlaybackCommand>()(
  'workout/WatchLivePlaybackCommand',
  {
    args: {},
    success: CmdSyncLive.RemoteLiveUpdateSchema,
    mode: 'switch',
    stream: true,
  },
) {
  static readonly layer: Layer.Layer<WatchLivePlaybackCommand, never, ClientSync> = this.toLayer(
    Effect.map(Client.ClientSync, (pool) => () => {
      const readKey = () => {
        const { livePlayback } = Queries.readPoolSnapshot(pool);
        if (livePlayback === null) {
          return '';
        }
        return `${livePlayback.id}|${livePlayback.updatedAt}|${livePlayback.status}|${livePlayback.stepIndex}|${livePlayback.stateJson}`;
      };
      return Client.watchSnapshot(readKey, pool.onChange).pipe(
        Stream.filter((key) => key.length > 0),
        Stream.mapEffect(() =>
          Effect.gen(function* () {
            const { livePlayback } = Queries.readPoolSnapshot(pool);
            if (livePlayback === null) {
              return null;
            }
            const nowMs = yield* Clock.currentTimeMillis;
            return {
              queuedWorkoutId: livePlayback.queuedWorkoutId,
              status: livePlayback.status,
              stateJson: livePlayback.stateJson,
              updatedAt: livePlayback.updatedAt,
              nowMs,
              localClientId: CmdSyncLive.currentSyncClientId(),
            };
          }),
        ),
        Stream.filter((entry): entry is CmdSyncLive.RemoteLiveUpdate => entry !== null),
      );
    }),
  );
}
