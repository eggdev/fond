import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';
import type { BlockRangeOption } from '@repo/design-system/ui/block-range-picker-options';

export type WaterfallKind = 'new' | 'upgrades' | 'returned' | 'downgrades' | 'left';

/** One account's move in recurring revenue over the period. */
export type WaterfallAccount = {
  readonly name: string;
  readonly plan: string;
  /** The change in monthly revenue, in `currency`: positive for a gain. */
  readonly amount: number;
};

/**
 * The words of the block, with English defaults. A template fills `{from}`,
 * `{to}`, `{period}`, `{added}`, `{removed}`, `{step}`, `{n}`, `{amount}` and `{pct}`.
 */
export type BlockMrrWaterfallLabels = BlockStatusLabels & {
  readonly period: string;
  readonly unit: string;
  readonly money: string;
  /** A share of starting revenue when the period started at none. */
  readonly notMeasured: string;
  readonly percent: string;
  readonly start: string;
  readonly end: string;
  readonly new: string;
  readonly upgrades: string;
  readonly returned: string;
  readonly downgrades: string;
  readonly left: string;
  readonly newTitle: string;
  readonly upgradesTitle: string;
  readonly returnedTitle: string;
  readonly downgradesTitle: string;
  readonly leftTitle: string;
  readonly ending: string;
  readonly keptPlus: string;
  readonly kept: string;
  readonly gainToLoss: string;
  readonly up: string;
  readonly down: string;
  readonly amount: string;
  readonly ofStart: string;
  readonly totalAfter: string;
  readonly accountOne: string;
  readonly accountMany: string;
  readonly moreOne: string;
  readonly moreMany: string;
  readonly rose: string;
  readonly fell: string;
  readonly summary: string;
  readonly showAccounts: string;
};

export const mrrWaterfallLabels: BlockMrrWaterfallLabels = {
  ...BlockAnalytics.blockStatusLabels,
  period: 'Period',
  unit: 'Unit',
  money: 'Amount',
  notMeasured: 'Not measured',
  percent: 'Percent',
  start: 'Start',
  end: 'End',
  new: 'New',
  upgrades: 'Upgrades',
  returned: 'Returned',
  downgrades: 'Downgrades',
  left: 'Left',
  newTitle: 'New accounts',
  upgradesTitle: 'Accounts that upgraded',
  returnedTitle: 'Accounts that returned',
  downgradesTitle: 'Accounts that downgraded',
  leftTitle: 'Accounts that left',
  ending: 'Ending revenue',
  keptPlus: 'Kept plus upgrades',
  kept: 'Revenue kept',
  gainToLoss: 'Gain to loss',
  up: 'Up',
  down: 'Down',
  amount: 'Amount',
  ofStart: 'Percent of start',
  totalAfter: 'Total after',
  accountOne: '{n} account',
  accountMany: '{n} accounts',
  moreOne: '{n} more account',
  moreMany: '{n} more accounts',
  rose: 'Revenue rose from {from} to {to}.',
  fell: 'Revenue fell from {from} to {to}.',
  summary:
    'Recurring revenue went from {from} to {to} in {period}. Accounts added {added} and removed {removed}.',
  showAccounts: '{step}: {n}, {amount}, {pct} of start. Show the accounts.',
};

/**
 * The options of `BlockMrrWaterfall`: a period's recurring revenue as a
 * bridge from start to end through each kind of account move, with the
 * accounts behind the picked bar. The caller owns the figures and answers
 * `onPeriodChange`. Web and native take the same shape.
 */
export type BlockMrrWaterfallOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  readonly subtitle?: string | undefined;
  /** The period's name in a sentence, such as `September 2026`. */
  readonly periodName: string;
  /** Recurring revenue at the start of the period, in `currency`. */
  readonly start: number;
  readonly accounts: Readonly<globalThis.Record<WaterfallKind, ReadonlyArray<WaterfallAccount>>>;
  /** An ISO 4217 code, such as `USD`. */
  readonly currency: string;
  readonly periods: ReadonlyArray<BlockRangeOption>;
  readonly period?: string | undefined;
  readonly defaultPeriod?: string | undefined;
  readonly onPeriodChange?: ((period: string) => M | undefined) | undefined;
  readonly labels?: Partial<BlockMrrWaterfallLabels> | undefined;
};
