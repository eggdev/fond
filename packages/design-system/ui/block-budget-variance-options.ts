import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';
import type { BlockRangeOption } from '@repo/design-system/ui/block-range-picker-options';

/** One line of a team's spend for the period shown. */
export type BudgetLine = {
  /** Unique within its team. */
  readonly name: string;
  /** The budget for the period shown. */
  readonly budget: number;
  /** What was spent in the period shown. */
  readonly actual: number;
};

/** A team and its lines. Its bar takes the team's categorical slot, in the order given. */
export type BudgetTeam = {
  readonly id: string;
  readonly name: string;
  readonly lines: ReadonlyArray<BudgetLine>;
};

/** The words of the block's affordances and figures, with English defaults. */
export type BlockBudgetVarianceLabels = BlockStatusLabels & {
  /** The name of the period picker. */
  readonly period: string;
  /** Between spend and budget: `$593.6K of $612K`. */
  readonly of: string;
  readonly over: string;
  readonly under: string;
  readonly overBudget: string;
  readonly underBudget: string;
  /** In place of a share when spend matches the budget. */
  readonly onBudget: string;
  /** In place of a share when a line has spend and no budget. */
  readonly noBudget: string;
  /** After a team's name, for its list of lines. */
  readonly lines: string;
};

export const budgetVarianceLabels: BlockBudgetVarianceLabels = {
  ...BlockAnalytics.blockStatusLabels,
  period: 'Period',
  of: 'of',
  over: 'over',
  under: 'under',
  overBudget: 'over budget',
  underBudget: 'under budget',
  onBudget: 'on budget',
  noBudget: 'no budget',
  lines: 'lines',
};

/**
 * The options of `BlockBudgetVariance`: teams' spend against budget for one
 * period. The caller owns the figures: it answers `onPeriodChange` with the
 * teams of the new period. Web and native take the same shape.
 */
export type BlockBudgetVarianceOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  /** Under the title, such as the company and the period: `Fernhill operating spend, October 2026`. */
  readonly subtitle?: string | undefined;
  /** The name of the total row: `Total operating spend`. */
  readonly totalLabel: string;
  /** An ISO 4217 code, such as `USD`. */
  readonly currency: string;
  readonly teams: ReadonlyArray<BudgetTeam>;
  readonly periods: ReadonlyArray<BlockRangeOption>;
  /** The period shown. Left out, the block keeps its own, starting at `defaultPeriod`. */
  readonly period?: string | undefined;
  readonly defaultPeriod?: string | undefined;
  readonly onPeriodChange?: ((period: string) => M | undefined) | undefined;
  /** The team open at first. One team is open at a time. */
  readonly defaultOpenTeam?: string | undefined;
  readonly labels?: Partial<BlockBudgetVarianceLabels> | undefined;
};
