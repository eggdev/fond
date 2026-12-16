import * as Queries from '@features/workout/model/workout-queries';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import * as StreakMath from '@repo/workout/types/streak-math';
import type { Layer } from 'effect';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

export class RecordHealthActiveDayCommand extends Command.Service<RecordHealthActiveDayCommand>()(
  'workout/RecordHealthActiveDayCommand',
  {
    args: { date: Schema.String },
    success: Schema.Boolean,
    mode: 'queue',
  },
) {
  static readonly layer: Layer.Layer<RecordHealthActiveDayCommand, never, ClientSync> =
    this.toLayer(
      Effect.map(
        Client.ClientSync,
        (pool) =>
          ({ date }) =>
            Effect.sync(() => {
              const snapshot = Queries.readPoolSnapshot(pool);
              const { streak } = snapshot;
              pool.run(Contract.saveStreak, {
                id: streak?.id ?? `streak-${snapshot.userId}`,
                userId: snapshot.userId,
                consecutiveScheduledCount: streak?.consecutiveScheduledCount ?? 0,
                earnedShortenTokens: streak?.earnedShortenTokens ?? 0,
                totalCompleted: streak?.totalCompleted ?? 0,
                scheduledWeekdaysJson:
                  streak?.scheduledWeekdaysJson ?? StreakMath.DEFAULT_SCHEDULED_WEEKDAYS_JSON,
                lastEvaluatedDate: streak?.lastEvaluatedDate ?? null,
                completedDatesJson: streak?.completedDatesJson ?? '[]',
                action: 'health-active-day',
                actionDate: date,
              });
              return true;
            }),
      ),
    );
}
