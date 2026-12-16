import { serverChange } from '@repo/sync/commands/server-change.server';
import * as EngineGroups from '@repo/sync/contract/engine-groups';
import * as Contract from '@repo/workout/contract/workout';
import * as QueuedWorkoutRepo from '@repo/workout/repo/queued-workout';
import * as StreakLedgerRepo from '@repo/workout/repo/streak-ledger';
import * as WorkoutSessionRepo from '@repo/workout/repo/workout-session';
import * as StreakMath from '@repo/workout/types/streak-math';
import { Clock, Effect } from 'effect';

export const completeWorkoutServer = serverChange(Contract.completeWorkout, {
  group: (input) => Effect.succeed(EngineGroups.userGroup.of(input.userId)),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      const existingQueued = yield* QueuedWorkoutRepo.findQueuedWorkout(
        db,
        actor.organizationId,
        input.queuedWorkoutId,
      );
      if (existingQueued?.status === 'completed') {
        return yield* refuse('already-completed', 'This workout has already been completed.');
      }

      const now = new Date(yield* Clock.currentTimeMillis);
      const sessionRow = yield* WorkoutSessionRepo.upsertWorkoutSession(db, {
        id: input.sessionId,
        organizationId: actor.organizationId,
        userId: input.userId,
        date: input.date,
        archetype: input.archetype,
        title: input.title,
        durationMinutes: input.durationMinutes,
        shortened: input.shortened,
        planJson: input.planJson,
        completedAt: now,
        exportedToHealth: input.exportedToHealth,
        updatedAt: now,
      });

      const queuedRow = yield* QueuedWorkoutRepo.upsertQueuedWorkout(db, {
        id: input.queuedWorkoutId,
        organizationId: actor.organizationId,
        userId: input.userId,
        date: input.date,
        archetype: input.archetype,
        title: input.title,
        durationMinutes: input.durationMinutes,
        status: 'completed',
        shortened: input.shortened,
        planJson: input.planJson,
        constraintsJson: existingQueued?.constraintsJson ?? '[]',
        updatedAt: now,
      });

      const existingStreak = yield* StreakLedgerRepo.findStreakLedger(
        db,
        actor.organizationId,
        input.streakId,
      );
      const currentSnapshot: StreakMath.LedgerSnapshot = existingStreak
        ? {
            consecutiveScheduledCount: existingStreak.consecutiveScheduledCount,
            earnedShortenTokens: existingStreak.earnedShortenTokens,
            totalCompleted: existingStreak.totalCompleted,
            lastEvaluatedDate: existingStreak.lastEvaluatedDate,
            completedDates: StreakMath.parseCompletedDates(existingStreak.completedDatesJson),
          }
        : {
            consecutiveScheduledCount: 0,
            earnedShortenTokens: 0,
            totalCompleted: 0,
            lastEvaluatedDate: null,
            completedDates: [],
          };

      const next = StreakMath.applyCompletedDate(currentSnapshot, input.date, {
        isScheduledDay: input.isScheduledDay,
        isShortened: input.shortened,
      });

      const streakRow = yield* StreakLedgerRepo.upsertStreakLedger(db, {
        id: input.streakId,
        organizationId: actor.organizationId,
        userId: input.userId,
        consecutiveScheduledCount: next.consecutiveScheduledCount,
        earnedShortenTokens: next.earnedShortenTokens,
        totalCompleted: next.totalCompleted,
        scheduledWeekdaysJson:
          existingStreak?.scheduledWeekdaysJson ?? StreakMath.DEFAULT_SCHEDULED_WEEKDAYS_JSON,
        lastEvaluatedDate: next.lastEvaluatedDate,
        completedDatesJson: JSON.stringify(next.completedDates),
        updatedAt: now,
      });

      return [
        WorkoutSessionRepo.toChange(sessionRow),
        QueuedWorkoutRepo.toChange(queuedRow),
        StreakLedgerRepo.toChange(streakRow),
      ];
    }),
});
