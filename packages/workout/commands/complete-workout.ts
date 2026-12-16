import * as ContractCommand from '@repo/sync/contract/command';
import * as Contract from '@repo/workout/contract/workout';
import * as StreakMath from '@repo/workout/types/streak-math';

export const completeWorkoutLocal = ContractCommand.localChange(
  Contract.completeWorkout,
  (draft, input) => {
    const existingSession = draft.get(Contract.workoutSessionRecord, input.sessionId);
    const existingQueued = draft.get(Contract.queuedWorkoutRecord, input.queuedWorkoutId);
    if (existingSession !== undefined && existingQueued?.status === 'completed') {
      return;
    }

    draft.put(Contract.workoutSessionRecord, {
      id: input.sessionId,
      userId: input.userId,
      date: input.date,
      archetype: input.archetype,
      title: input.title,
      durationMinutes: input.durationMinutes,
      shortened: input.shortened,
      planJson: input.planJson,
      completedAt: input.at,
      exportedToHealth: input.exportedToHealth,
      updatedAt: input.at,
    });

    draft.put(Contract.queuedWorkoutRecord, {
      id: input.queuedWorkoutId,
      userId: input.userId,
      date: input.date,
      archetype: input.archetype,
      title: input.title,
      durationMinutes: input.durationMinutes,
      status: 'completed',
      shortened: input.shortened,
      planJson: input.planJson,
      constraintsJson: existingQueued?.constraintsJson ?? '[]',
      updatedAt: input.at,
    });

    const existingStreak = draft.get(Contract.streakLedgerRecord, input.streakId);
    const currentSnapshot: StreakMath.LedgerSnapshot = existingStreak
      ? {
          consecutiveScheduledCount: existingStreak.consecutiveScheduledCount,
          earnedShortenTokens: existingStreak.earnedShortenTokens,
          totalCompleted: existingStreak.totalCompleted,
          lastEvaluatedDate: existingStreak.lastEvaluatedDate ?? null,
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

    draft.put(Contract.streakLedgerRecord, {
      id: input.streakId,
      userId: input.userId,
      consecutiveScheduledCount: next.consecutiveScheduledCount,
      earnedShortenTokens: next.earnedShortenTokens,
      totalCompleted: next.totalCompleted,
      scheduledWeekdaysJson:
        existingStreak?.scheduledWeekdaysJson ?? StreakMath.DEFAULT_SCHEDULED_WEEKDAYS_JSON,
      lastEvaluatedDate: next.lastEvaluatedDate,
      completedDatesJson: JSON.stringify(next.completedDates),
      updatedAt: input.at,
    });
  },
);
