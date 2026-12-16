import { serverChange } from '@repo/sync/commands/server-change.server';
import * as EngineGroups from '@repo/sync/contract/engine-groups';
import * as Contract from '@repo/workout/contract/workout';
import type { StreakLedgerRow } from '@repo/workout/repo/schema';
import * as StreakLedgerRepo from '@repo/workout/repo/streak-ledger';
import * as StreakMath from '@repo/workout/types/streak-math';
import { Clock, Effect } from 'effect';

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
};

function clampTokens(tokens: number): number {
  return Math.min(StreakMath.MAX_EARNED_SHORTEN_TOKENS, Math.max(0, tokens));
}

function buildServerSnapshot(
  existing: StreakLedgerRow | undefined,
  input: SaveStreakInput,
): StreakMath.LedgerSnapshot {
  if (existing !== undefined) {
    return {
      consecutiveScheduledCount: existing.consecutiveScheduledCount,
      earnedShortenTokens: existing.earnedShortenTokens,
      totalCompleted: existing.totalCompleted,
      lastEvaluatedDate: existing.lastEvaluatedDate,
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

function buildNextRow(
  existing: StreakLedgerRow | undefined,
  input: SaveStreakInput,
  organizationId: string,
  now: Date,
): StreakLedgerRow {
  const base = buildServerSnapshot(existing, input);
  if (input.action === 'redeem-shorten') {
    return {
      id: input.id,
      organizationId,
      userId: input.userId,
      consecutiveScheduledCount: base.consecutiveScheduledCount,
      earnedShortenTokens: base.earnedShortenTokens - 1,
      totalCompleted: base.totalCompleted,
      scheduledWeekdaysJson: existing?.scheduledWeekdaysJson ?? input.scheduledWeekdaysJson,
      lastEvaluatedDate: base.lastEvaluatedDate,
      completedDatesJson: existing?.completedDatesJson ?? input.completedDatesJson,
      updatedAt: now,
    };
  }
  if (input.action === 'health-active-day' && input.actionDate) {
    const next = StreakMath.applyCompletedDate(base, input.actionDate, {
      isScheduledDay: true,
      isShortened: false,
    });
    return {
      id: input.id,
      organizationId,
      userId: input.userId,
      consecutiveScheduledCount: next.consecutiveScheduledCount,
      earnedShortenTokens: next.earnedShortenTokens,
      totalCompleted: next.totalCompleted,
      scheduledWeekdaysJson: existing?.scheduledWeekdaysJson ?? input.scheduledWeekdaysJson,
      lastEvaluatedDate: next.lastEvaluatedDate,
      completedDatesJson: JSON.stringify(next.completedDates),
      updatedAt: now,
    };
  }
  return {
    id: input.id,
    organizationId,
    userId: input.userId,
    consecutiveScheduledCount: Math.max(0, input.consecutiveScheduledCount),
    earnedShortenTokens: clampTokens(input.earnedShortenTokens),
    totalCompleted: Math.max(0, input.totalCompleted),
    scheduledWeekdaysJson: input.scheduledWeekdaysJson,
    lastEvaluatedDate: input.lastEvaluatedDate ?? null,
    completedDatesJson: input.completedDatesJson,
    updatedAt: now,
  };
}

export const saveStreakServer = serverChange(Contract.saveStreak, {
  group: (input) => Effect.succeed(EngineGroups.userGroup.of(input.userId)),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      const existing = yield* StreakLedgerRepo.findStreakLedger(db, actor.organizationId, input.id);
      if (input.action === 'redeem-shorten') {
        const availableTokens = existing?.earnedShortenTokens ?? input.earnedShortenTokens;
        if (availableTokens < 1) {
          return yield* refuse(
            'no-shorten-tokens',
            'No earned shorten tokens are available to redeem.',
          );
        }
      }
      const now = new Date(yield* Clock.currentTimeMillis);
      const saved = yield* StreakLedgerRepo.upsertStreakLedger(
        db,
        buildNextRow(existing, input, actor.organizationId, now),
      );
      return [StreakLedgerRepo.toChange(saved)];
    }),
});
