import * as ContractCommand from '@repo/sync/contract/command';
import * as Contract from '@repo/workout/contract/workout';
import type { StreakLedgerRecord } from '@repo/workout/contract/workout';
import * as StreakMath from '@repo/workout/types/streak-math';

type SaveStreakInput = {
  readonly id: string;
  readonly userId: string;
  readonly consecutiveScheduledCount: number;
  readonly earnedShortenTokens: number;
  readonly totalCompleted: number;
  readonly scheduledWeekdaysJson: string;
  readonly lastEvaluatedDate?: string | null;
  readonly completedDatesJson: string;
  readonly action: 'sync' | 'redeem-shorten' | 'health-active-day';
  readonly actionDate?: string | null;
  readonly at: string;
};

function clampTokens(tokens: number): number {
  return Math.min(StreakMath.MAX_EARNED_SHORTEN_TOKENS, Math.max(0, tokens));
}

function buildBaseSnapshot(
  existing: StreakLedgerRecord | undefined,
  input: SaveStreakInput,
): StreakMath.LedgerSnapshot {
  if (existing !== undefined) {
    return {
      consecutiveScheduledCount: existing.consecutiveScheduledCount,
      earnedShortenTokens: existing.earnedShortenTokens,
      totalCompleted: existing.totalCompleted,
      lastEvaluatedDate: existing.lastEvaluatedDate ?? null,
      completedDates: StreakMath.parseCompletedDates(existing.completedDatesJson),
    };
  }
  return {
    consecutiveScheduledCount: Math.max(0, input.consecutiveScheduledCount),
    earnedShortenTokens: clampTokens(input.earnedShortenTokens),
    totalCompleted: Math.max(0, input.totalCompleted),
    lastEvaluatedDate: input.lastEvaluatedDate ?? null,
    completedDates: StreakMath.parseCompletedDates(input.completedDatesJson),
  };
}

function nextStreakRecord(
  existing: StreakLedgerRecord | undefined,
  input: SaveStreakInput,
): StreakLedgerRecord {
  if (input.action === 'redeem-shorten') {
    const base = buildBaseSnapshot(existing, input);
    return {
      id: input.id,
      userId: input.userId,
      consecutiveScheduledCount: base.consecutiveScheduledCount,
      earnedShortenTokens: Math.max(0, base.earnedShortenTokens - 1),
      totalCompleted: base.totalCompleted,
      scheduledWeekdaysJson: existing?.scheduledWeekdaysJson ?? input.scheduledWeekdaysJson,
      lastEvaluatedDate: base.lastEvaluatedDate,
      completedDatesJson: existing?.completedDatesJson ?? input.completedDatesJson,
      updatedAt: input.at,
    };
  }

  if (input.action === 'health-active-day' && input.actionDate) {
    const next = StreakMath.applyCompletedDate(
      buildBaseSnapshot(existing, input),
      input.actionDate,
      {
        isScheduledDay: true,
        isShortened: false,
      },
    );
    return {
      id: input.id,
      userId: input.userId,
      consecutiveScheduledCount: next.consecutiveScheduledCount,
      earnedShortenTokens: next.earnedShortenTokens,
      totalCompleted: next.totalCompleted,
      scheduledWeekdaysJson: existing?.scheduledWeekdaysJson ?? input.scheduledWeekdaysJson,
      lastEvaluatedDate: next.lastEvaluatedDate,
      completedDatesJson: JSON.stringify(next.completedDates),
      updatedAt: input.at,
    };
  }

  return {
    id: input.id,
    userId: input.userId,
    consecutiveScheduledCount: Math.max(0, input.consecutiveScheduledCount),
    earnedShortenTokens: clampTokens(input.earnedShortenTokens),
    totalCompleted: Math.max(0, input.totalCompleted),
    scheduledWeekdaysJson: input.scheduledWeekdaysJson,
    lastEvaluatedDate: input.lastEvaluatedDate ?? null,
    completedDatesJson: input.completedDatesJson,
    updatedAt: input.at,
  };
}

export const saveStreakLocal = ContractCommand.localChange(Contract.saveStreak, (draft, input) => {
  const existing = draft.get(Contract.streakLedgerRecord, input.id);
  if (existing !== undefined && existing.updatedAt === input.at && input.action !== 'sync') {
    return;
  }
  draft.put(Contract.streakLedgerRecord, nextStreakRecord(existing, input));
});
