import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import type { Layer } from 'effect';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

export class SaveScheduleWeekdaysCommand extends Command.Service<SaveScheduleWeekdaysCommand>()(
  'workout/SaveScheduleWeekdaysCommand',
  {
    args: { weekdays: Schema.Array(Schema.Int) },
    success: Schema.Boolean,
    mode: 'queue',
  },
) {
  static readonly layer: Layer.Layer<SaveScheduleWeekdaysCommand, never, ClientSync> = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) =>
        ({ weekdays }) =>
          Effect.sync(() => {
            const snapshot = Queries.readPoolSnapshot(pool);
            const { streak } = snapshot;
            const valid = [...new Set(weekdays)]
              .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
              .toSorted((a, b) => a - b);
            const finalDays = valid.length > 0 ? valid : [1, 3, 5];
            pool.run(Contract.saveStreak, {
              id: streak?.id ?? `streak-${snapshot.userId}`,
              userId: snapshot.userId,
              consecutiveScheduledCount: streak?.consecutiveScheduledCount ?? 0,
              earnedShortenTokens: streak?.earnedShortenTokens ?? 0,
              totalCompleted: streak?.totalCompleted ?? 0,
              scheduledWeekdaysJson: JSON.stringify(finalDays),
              lastEvaluatedDate: streak?.lastEvaluatedDate ?? null,
              completedDatesJson: streak?.completedDatesJson ?? '[]',
              action: 'sync',
            });
            return true;
          }),
    ),
  );
}
