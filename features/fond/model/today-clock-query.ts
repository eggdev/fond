import { Clock, Effect, Schema, Stream } from 'effect';
import { Query } from 'effect/ui';

function formatYmd(ms: number): string {
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function weekMondayYmd(ms: number): string {
  const date = new Date(ms);
  const weekday = date.getUTCDay();
  const daysSinceMonday = weekday === 0 ? 6 : weekday - 1;
  return formatYmd(ms - daysSinceMonday * 86_400_000);
}

/** Deterministic Effect Clock query returning today's YYYY-MM-DD and Monday week key. */
export class TodayClockQuery extends Query.StreamService<TodayClockQuery>()(
  'fond/TodayClockQuery',
  {
    args: {},
    success: Schema.Struct({ todayDate: Schema.String, weekOf: Schema.String }),
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer = this.toLayer(
    Effect.succeed(() =>
      Stream.fromEffect(
        Effect.map(Clock.currentTimeMillis, (ms) => ({
          todayDate: formatYmd(ms),
          weekOf: weekMondayYmd(ms),
        })),
      ),
    ),
  );
}
