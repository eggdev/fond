import { InvalidDateError } from '@repo/workout/types/invalid-date-error';
import { NoShortenTokensError } from '@repo/workout/types/no-shorten-tokens-error';
import * as StreakMath from '@repo/workout/types/streak-math';
import type { StreakLedger, TrainingSchedule, Weekday } from '@repo/workout/types/workout';
import { Effect } from 'effect';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/u;
const WEEKDAYS: ReadonlyArray<Weekday> = [0, 1, 2, 3, 4, 5, 6];

function parseDateParts(date: string): [number, number, number] {
  const parts = date.split('-').map((p) => Math.trunc(Number(p)));
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

function validateIsoDate(date: string): Effect.Effect<string, InvalidDateError> {
  if (!ISO_DATE_RE.test(date)) {
    return Effect.fail(
      new InvalidDateError({
        date,
        message: `Expected ISO calendar date YYYY-MM-DD, received '${date}'.`,
      }),
    );
  }
  const [year, month, day] = parseDateParts(date);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return Effect.fail(
      new InvalidDateError({
        date,
        message: `Calendar date '${date}' is not a valid date.`,
      }),
    );
  }
  return Effect.succeed(date);
}

export function weekdayForIsoDate(date: string): Effect.Effect<Weekday, InvalidDateError> {
  return Effect.map(validateIsoDate(date), (validDate) => {
    const [year, month, day] = parseDateParts(validDate);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return WEEKDAYS[parsed.getUTCDay()] ?? 0;
  });
}

export function isScheduledTrainingDay(
  schedule: TrainingSchedule,
  date: string,
): Effect.Effect<boolean, InvalidDateError> {
  return Effect.map(weekdayForIsoDate(date), (weekday) =>
    schedule.scheduledWeekdays.includes(weekday),
  );
}

export function createStreakLedger(memberId: string): StreakLedger {
  return {
    memberId,
    consecutiveScheduledCount: 0,
    earnedShortenTokens: 0,
    totalCompleted: 0,
    lastEvaluatedDate: null,
    completedDates: [],
  };
}

export type RecordCompletedWorkoutOptions = {
  readonly isScheduledDay: boolean;
  readonly isShortened?: boolean;
};

export function recordCompletedWorkout(
  ledger: StreakLedger,
  date: string,
  options: RecordCompletedWorkoutOptions,
): Effect.Effect<StreakLedger, InvalidDateError> {
  return Effect.gen(function* () {
    const validDate = yield* validateIsoDate(date);
    const next = StreakMath.applyCompletedDate(ledger, validDate, {
      isScheduledDay: options.isScheduledDay,
      isShortened: options.isShortened === true,
    });
    return { memberId: ledger.memberId, ...next };
  });
}

export type RecordMissedDayOptions = {
  readonly isScheduledRestDay: boolean;
  readonly healthActiveDay: boolean;
};

export function recordMissedDay(
  ledger: StreakLedger,
  date: string,
  options: RecordMissedDayOptions,
): Effect.Effect<StreakLedger, InvalidDateError> {
  return Effect.gen(function* () {
    const validDate = yield* validateIsoDate(date);
    if (options.isScheduledRestDay) {
      return { ...ledger, lastEvaluatedDate: validDate };
    }
    if (options.healthActiveDay) {
      return yield* recordCompletedWorkout(ledger, validDate, {
        isScheduledDay: true,
        isShortened: false,
      });
    }
    return { ...ledger, consecutiveScheduledCount: 0, lastEvaluatedDate: validDate };
  });
}

export function redeemShortenToken(
  ledger: StreakLedger,
): Effect.Effect<StreakLedger, NoShortenTokensError> {
  if (ledger.earnedShortenTokens < 1) {
    return Effect.fail(
      new NoShortenTokensError({
        memberId: ledger.memberId,
        availableTokens: ledger.earnedShortenTokens,
        message: `Member '${ledger.memberId}' has no earned shorten tokens available to redeem.`,
      }),
    );
  }
  return Effect.succeed({
    ...ledger,
    earnedShortenTokens: ledger.earnedShortenTokens - 1,
  });
}
