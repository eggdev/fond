import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';
import type { Status } from '@repo/design-system/ui/block-colors';
import type { BlockRangeOption } from '@repo/design-system/ui/block-range-picker-options';
import type { IconShape } from '@repo/design-system/ui/options';

/** One signal of the account's health over the period shown. */
export type AccountSignal = {
  readonly id: string;
  readonly label: string;
  readonly icon: ReadonlyArray<IconShape>;
  /** The current reading, as the caller words it: `395 a week`. */
  readonly value: string;
  readonly status: Status;
  /** Change over the period, in percent. */
  readonly change: number;
  /** Readings over the period, oldest first, for the trend line. */
  readonly trend: ReadonlyArray<number>;
};

/** The plan's renewal: the date as ISO, such as `2026-12-12`, and the days left of its term. */
export type AccountRenewal = {
  readonly date: string;
  readonly daysLeft: number;
  readonly termDays: number;
};

/** The words of the block, with English defaults. A template fills its `{name}` slots. */
export type BlockAccountHealthLabels = BlockStatusLabels & {
  readonly period: string;
  readonly ofHundred: string;
  readonly scoreDown: string;
  readonly scoreUp: string;
  readonly scoreSame: string;
  readonly renews: string;
  readonly renewsOne: string;
  readonly termPassed: string;
  readonly signals: string;
  readonly up: string;
  readonly down: string;
  readonly good: string;
  readonly watch: string;
  readonly risk: string;
  readonly writeAgain: string;
  readonly writing: string;
  readonly writingSummary: string;
  readonly nextStep: string;
  readonly addTask: string;
  readonly taskAdded: string;
  readonly addingTask: string;
};

export const accountHealthLabels: BlockAccountHealthLabels = {
  ...BlockAnalytics.blockStatusLabels,
  period: 'Trend period',
  ofHundred: 'of 100',
  scoreDown: 'Down {points} points over {period}.',
  scoreUp: 'Up {points} points over {period}.',
  scoreSame: 'No change over {period}.',
  renews: 'Renews {date}, {days} days left',
  renewsOne: 'Renews {date}, 1 day left',
  termPassed: '{pct} of the plan term has passed',
  signals: 'Signals',
  up: 'Up',
  down: 'Down',
  good: 'Good',
  watch: 'Watch',
  risk: 'At risk',
  writeAgain: 'Write again',
  writing: 'Writing',
  writingSummary: 'Writing a new summary',
  nextStep: 'Next step',
  addTask: 'Add to my tasks',
  taskAdded: 'Added to my tasks',
  addingTask: 'Adding to my tasks',
};

/**
 * The options of `BlockAccountHealth`: one account's score, renewal and
 * signals over a period, a written summary and a next step. The caller owns
 * every figure: it answers `onPeriodChange` with the period's signals,
 * `onRewrite` with a new summary and `onAddTask` by adding the task. Web and
 * native take the same shape.
 */
export type BlockAccountHealthOptions<M> = BlockStatusOptions<M> & {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** The account's name. */
  readonly title: string;
  /** Such as the plan: `Group plan, 5 clinics`. */
  readonly subtitle?: string | undefined;
  /** The health score, out of 100. Its band picks the status role. */
  readonly score: number;
  /** The score's change over the period shown, in points. */
  readonly scoreChange: number;
  readonly renewal: AccountRenewal;
  readonly signals: ReadonlyArray<AccountSignal>;
  readonly periods: ReadonlyArray<BlockRangeOption>;
  /**
   * The period shown. Left out, the block keeps its own, starting at
   * `defaultPeriod`, and moves it at once on a pick. A caller that loads a
   * period's figures controls `period` and sets `status: 'loading'` until they
   * arrive, so the picker never names a period whose figures are not shown.
   */
  readonly period?: string | undefined;
  readonly defaultPeriod?: string | undefined;
  readonly onPeriodChange?: ((period: string) => M | undefined) | undefined;
  readonly summary: string;
  /** A new summary is being written: the summary dims and "Write again" waits. */
  readonly writing?: boolean | undefined;
  /** Left out, the block offers no "Write again". */
  readonly onRewrite?: (() => M | undefined) | undefined;
  readonly nextStep: string;
  /** The next step is on the person's tasks. */
  readonly taskAdded?: boolean | undefined;
  /** The task is saving: "Add to my tasks" waits and a second press sends nothing. */
  readonly addingTask?: boolean | undefined;
  /** The caller could not add the task: what to tell the person, such as `Could not add the task. Try again.`. */
  readonly taskError?: string | undefined;
  /** Left out, the block offers no "Add to my tasks". */
  readonly onAddTask?: (() => M | undefined) | undefined;
  readonly labels?: Partial<BlockAccountHealthLabels> | undefined;
};
