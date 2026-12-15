import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** One metered resource of the billing period: usage so far, its forecast and its budget. */
export type UsageMeter = {
  readonly id: string;
  /** The picker's name for it, such as `Video`. */
  readonly label: string;
  /** The headline's name for it, such as `Video visits`. */
  readonly noun: string;
  /** Such as `minutes`. */
  readonly unit: string;
  /** The first day of the period, as an ISO date such as `2026-10-11`. */
  readonly start: string;
  /** How many days the period has. */
  readonly days: number;
  /** Cumulative usage at the end of each day so far; its length is today's day of the period. */
  readonly actual: ReadonlyArray<number>;
  /** The forecast total at the end of the period, and its likely range. */
  readonly projected: number;
  readonly low: number;
  readonly high: number;
  /** The budget for the period. The caller owns it and answers `onBudgetChange`. */
  readonly budget: number;
  readonly budgetStep: number;
  /** The top of the chart's axis and the step between its labels. */
  readonly axisMax: number;
  readonly axisStep: number;
  /** What each unit over the budget costs, in `currency`. */
  readonly overageRate: number;
};

/**
 * The words of the block, with English defaults. A template fills `{noun}`
 * and `{date}`.
 */
export type BlockUsageForecastLabels = BlockStatusLabels & {
  readonly meter: string;
  readonly usedSoFar: string;
  readonly by: string;
  readonly extraCost: string;
  readonly noneExpected: string;
  readonly ofBudget: string;
  readonly to: string;
  readonly forecast: string;
  /** After a forecast day's date: `Monday, Nov 2, forecast`. */
  readonly forecastDay: string;
  readonly range: string;
  readonly shareOfBudget: string;
  readonly underBudget: string;
  readonly overBudget: string;
  readonly today: string;
  readonly budget: string;
  readonly saving: string;
  readonly decreaseBudget: string;
  readonly increaseBudget: string;
  readonly usageByDay: string;
  readonly chartHelp: string;
  readonly headlineUnder: string;
  readonly headlinePassed: string;
  readonly headlineReach: string;
};

export const usageForecastLabels: BlockUsageForecastLabels = {
  ...BlockAnalytics.blockStatusLabels,
  meter: 'Usage',
  usedSoFar: 'Used so far',
  by: 'By',
  extraCost: 'Extra cost',
  noneExpected: 'None expected',
  ofBudget: 'of budget',
  to: 'to',
  forecast: 'Forecast',
  forecastDay: 'forecast',
  range: 'Range',
  shareOfBudget: 'Share of budget',
  underBudget: 'under the budget',
  overBudget: 'over the budget',
  today: 'Today',
  budget: 'Budget',
  saving: 'Saving',
  decreaseBudget: 'Decrease budget',
  increaseBudget: 'Increase budget',
  usageByDay: 'Usage by day',
  chartHelp: 'Arrow keys read each day.',
  headlineUnder: '{noun} stay under the budget this period.',
  headlinePassed: '{noun} passed the budget on {date}.',
  headlineReach: '{noun} reach the budget on {date}.',
};

/**
 * The options of `BlockUsageForecast`: a meter's usage so far, its forecast
 * with a likely range, and a budget line the user drags. The caller owns each
 * budget: it answers `onBudgetChange`, and `pendingBudget` names the meter
 * whose save is in flight. Web and native take the same shape.
 */
export type BlockUsageForecastOptions<M> = BlockStatusOptions<M> & {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  /** Under the title, such as `Day 21 of 31, ends Nov 10`. */
  readonly subtitle?: string | undefined;
  readonly meters: ReadonlyArray<UsageMeter>;
  /** The meter shown at first. */
  readonly defaultMeter?: string | undefined;
  /** An ISO 4217 code for the extra cost, such as `USD`. */
  readonly currency: string;
  readonly onBudgetChange?:
    | ((change: { meter: string; budget: number }) => M | undefined)
    | undefined;
  /** The meter whose budget is saving, by id; only that meter says Saving. */
  readonly pendingBudget?: string | undefined;
  /**
   * A budget save the caller could not make: the meter's id and what to tell the
   * person, naming the meter, such as `Could not save the Reminders budget. Try
   * again.`. The note shows whichever meter is on screen, and that meter's budget
   * takes the error border; the block keeps the budget the caller passes.
   */
  readonly budgetError?: { readonly meter: string; readonly message: string } | undefined;
  readonly labels?: Partial<BlockUsageForecastLabels> | undefined;
};
