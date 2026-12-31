import * as CmdSyncLive from '@features/workout/model/cmd-sync-live';
import type { Layer } from 'effect';
import { Clock, Effect } from 'effect';
import { Command } from 'effect/ui';

export class ReadLiveClockCommand extends Command.Service<ReadLiveClockCommand>()(
  'workout/ReadLiveClockCommand',
  {
    args: {},
    success: CmdSyncLive.LiveClockSampleSchema,
    mode: 'switch',
  },
) {
  static readonly layer: Layer.Layer<ReadLiveClockCommand> = this.toLayer(
    Effect.succeed(() =>
      Effect.map(Clock.currentTimeMillis, (nowMs) => ({
        nowMs,
        localClientId: CmdSyncLive.currentSyncClientId(),
      })),
    ),
  );
}
