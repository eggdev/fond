import { Clock, Effect, Schedule, Schema, Stream } from 'effect';
import { Query } from 'effect/ui';

export type LocalClockSnapshot = {
  readonly todayDate: string;
  readonly weekOf: string;
};

export function formatLocalYmd(ms: number): string {
  const date = new Date(ms);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function localWeekMondayYmd(ms: number): string {
  const date = new Date(ms);
  const weekday = date.getDay();
  const daysSinceMonday = weekday === 0 ? 6 : weekday - 1;
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysSinceMonday);
  return formatLocalYmd(monday.getTime());
}

export function localClockSnapshot(ms: number): LocalClockSnapshot {
  return {
    todayDate: formatLocalYmd(ms),
    weekOf: localWeekMondayYmd(ms),
  };
}

/** Synchronous local calendar fallback while TodayClockQuery initializes. */
export function fallbackLocalClock(): LocalClockSnapshot {
  return localClockSnapshot(Clock.Clock.defaultValue().currentTimeMillisUnsafe());
}

/** Deterministic time-of-day meal slot default from a millisecond timestamp. */
export function defaultMealSlotAt(ms: number): 'breakfast' | 'lunch' | 'dinner' | 'snack' {
  const hour = new Date(ms).getHours();
  if (hour < 11) {
    return 'breakfast';
  }
  if (hour < 15) {
    return 'lunch';
  }
  if (hour < 17) {
    return 'snack';
  }
  return 'dinner';
}

export function currentDefaultMealSlot(): 'breakfast' | 'lunch' | 'dinner' | 'snack' {
  return defaultMealSlotAt(Clock.Clock.defaultValue().currentTimeMillisUnsafe());
}

const readClockSnapshot = Effect.map(Clock.currentTimeMillis, localClockSnapshot);

/**
 * Deterministic Effect Clock query returning today's local YYYY-MM-DD and Monday week key.
 * Polls Effect's Clock every 60 seconds and only re-emits when the local calendar day changes.
 */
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
      Stream.concat(
        Stream.fromEffect(readClockSnapshot),
        Stream.fromSchedule(Schedule.spaced('60 seconds')).pipe(
          Stream.mapEffect(() => readClockSnapshot),
        ),
      ).pipe(
        Stream.changesWith(
          (previous, next) =>
            previous.todayDate === next.todayDate && previous.weekOf === next.weekOf,
        ),
      ),
    ),
  );
}
