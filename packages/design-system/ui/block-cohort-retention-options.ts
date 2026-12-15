import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';
import type { BlockRangeOption } from '@repo/design-system/ui/block-range-picker-options';

/** One cohort: who joined in a period, and how many were still active each month after. */
export type Cohort = {
  readonly id: string;
  /** Such as `Feb 2026`. */
  readonly label: string;
  readonly size: number;
  /** How many were still active at month 0, 1, 2… as far as the cohort has reached. */
  readonly kept: ReadonlyArray<number>;
};

/**
 * The words of the block, with English defaults. A template fills
 * `{cohort}`, `{month}`, `{months}`, `{n}`, `{pct}`, `{kept}`, `{size}` and `{segment}`.
 */
export type BlockCohortRetentionLabels = BlockStatusLabels & {
  readonly segment: string;
  readonly view: string;
  readonly heatmap: string;
  readonly curves: string;
  readonly afterOne: string;
  readonly afterMany: string;
  readonly ofSize: string;
  /** The count beside a label that already names the unit: `{kept} of {size}`. */
  readonly keptOf: string;
  readonly headline: string;
  readonly cohortTitle: string;
  readonly month: string;
  readonly retained: string;
  readonly size: string;
  readonly cohortColumn: string;
  readonly notReached: string;
  readonly cellLabel: string;
  readonly gridLabel: string;
  readonly curvesHelp: string;
  readonly monthsSince: string;
  readonly inspect: string;
};

export const cohortRetentionLabels: BlockCohortRetentionLabels = {
  ...BlockAnalytics.blockStatusLabels,
  segment: 'Segment',
  view: 'View',
  heatmap: 'Heatmap',
  curves: 'Curves',
  afterOne: 'After {n} month',
  afterMany: 'After {n} months',
  ofSize: '{kept} of {size}',
  keptOf: '{kept} of {size}',
  headline: '{cohort} holds best: {pct} retained after {months} months.',
  cohortTitle: '{cohort} cohort',
  month: 'Month',
  retained: 'Retained',
  size: 'Size',
  cohortColumn: 'Cohort',
  notReached: 'Not reached yet',
  cellLabel: '{cohort}, month {month}: {pct} retained, {kept} of {size}',
  gridLabel: '{segment} retention, by cohort and months since joining',
  curvesHelp: 'Retention curves, one per cohort. Arrow keys move between months and curves.',
  monthsSince: 'Months since joining',
  inspect: 'Inspect {cohort}',
};

/**
 * The options of `BlockCohortRetention`: each cohort's retention as a
 * heatmap or as curves, for one segment. The caller owns the cohorts and
 * answers `onSegmentChange`. Web and native take the same shape.
 */
export type BlockCohortRetentionOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly cohorts: ReadonlyArray<Cohort>;
  readonly segments: ReadonlyArray<BlockRangeOption>;
  /** The segment shown. Left out, the block keeps its own, starting at `defaultSegment`. */
  readonly segment?: string | undefined;
  readonly defaultSegment?: string | undefined;
  readonly onSegmentChange?: ((segment: string) => M | undefined) | undefined;
  readonly defaultView?: 'heatmap' | 'curves' | undefined;
  readonly labels?: Partial<BlockCohortRetentionLabels> | undefined;
};
