/**
 * Pure, portable streak arithmetic shared between optimistic local command
 * handlers and transactional server command handlers.
 */

export const MAX_EARNED_SHORTEN_TOKENS = 3;
export const WORKOUTS_PER_TOKEN = 3;
export const DEFAULT_SCHEDULED_WEEKDAYS_JSON = '[1,3,5]';

export type LedgerSnapshot = {
  readonly consecutiveScheduledCount: number;
  readonly earnedShortenTokens: number;
  readonly totalCompleted: number;
  readonly lastEvaluatedDate: string | null;
  readonly completedDates: ReadonlyArray<string>;
};

export function parseCompletedDates(json: string): string[] {
  try {
    const parsed: unknown = JSON.parse(json);
    if (!globalThis.Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((entry): entry is string => typeof entry === 'string');
  } catch {
    return [];
  }
}

export function applyCompletedDate(
  ledger: LedgerSnapshot,
  date: string,
  options: { readonly isScheduledDay: boolean; readonly isShortened: boolean },
): LedgerSnapshot {
  if (ledger.completedDates.includes(date)) {
    return {
      ...ledger,
      lastEvaluatedDate: date,
    };
  }
  const earnsStreakCredit = options.isScheduledDay || !options.isShortened;
  const nextConsecutive = earnsStreakCredit
    ? ledger.consecutiveScheduledCount + 1
    : ledger.consecutiveScheduledCount;
  const earnedToken =
    earnsStreakCredit && nextConsecutive > 0 && nextConsecutive % WORKOUTS_PER_TOKEN === 0;
  const nextTokens = earnedToken
    ? Math.min(MAX_EARNED_SHORTEN_TOKENS, ledger.earnedShortenTokens + 1)
    : Math.min(MAX_EARNED_SHORTEN_TOKENS, Math.max(0, ledger.earnedShortenTokens));

  return {
    consecutiveScheduledCount: nextConsecutive,
    earnedShortenTokens: nextTokens,
    totalCompleted: ledger.totalCompleted + 1,
    lastEvaluatedDate: date,
    completedDates: [...ledger.completedDates, date],
  };
}
