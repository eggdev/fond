import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';
import type { BlockRangeOption } from '@repo/design-system/ui/block-range-picker-options';

/** One figure of the range shown: a value per day and the same days before. */
export type DashboardMetric = {
  readonly id: string;
  readonly label: string;
  /** Such as `min`. Empty for a count. */
  readonly unit: string;
  /** How a day's values make the total: added up, or averaged. */
  readonly agg: 'sum' | 'mean';
  /** Which way is good. It picks the delta's role. */
  readonly good: 'up' | 'down';
  /** Each day of the range, as an ISO date such as `2026-10-31`. */
  readonly dates: ReadonlyArray<string>;
  readonly current: ReadonlyArray<number>;
  /** A value per day of the period before, as long as the range; empty in the figure's first period. */
  readonly before: ReadonlyArray<number>;
};

/** A ranked list under the chart, such as the busiest clinics. */
export type DashboardSplit = {
  readonly id: string;
  readonly title: string;
  /** What each count is, for a screen reader: `Bookings`. */
  readonly countLabel: string;
  readonly items: ReadonlyArray<{ readonly name: string; readonly value: number }>;
};

/** The words of the block, with English defaults. A template fills `{label}`, `{date}` and `{days}`. */
export type BlockMetricsDashboardLabels = BlockStatusLabels & {
  readonly range: string;
  readonly figure: string;
  readonly download: string;
  readonly up: string;
  /**
   * A tile with no period before: the caller passed an empty `before`, which
   * means the figure's first period.
   */
  readonly noBefore: string;
  /** A tile whose period before summed to zero: the change has no share. */
  readonly fromZero: string;
  /** A tile at zero now and before. */
  readonly noChange: string;
  readonly down: string;
  readonly vs: string;
  readonly compare: string;
  readonly byDay: string;
  readonly peakedOn: string;
  readonly chartHelp: string;
};

export const metricsDashboardLabels: BlockMetricsDashboardLabels = {
  ...BlockAnalytics.blockStatusLabels,
  range: 'Range',
  figure: 'Figure',
  download: 'Download data',
  up: 'Up',
  noBefore: 'New',
  fromZero: 'from 0',
  noChange: 'No change',
  down: 'Down',
  vs: 'vs',
  compare: 'Compare with the {days} days before',
  byDay: '{label} by day',
  peakedOn: '{label} peaked on {date}.',
  chartHelp: '{label} over {days} days. Arrow keys inspect each day.',
};

/**
 * The options of `BlockMetricsDashboard`: a tile per figure, the picked
 * figure's trend against the period before, and ranked splits. The caller
 * owns the figures and answers `onRangeChange`. Web and native take the same
 * shape.
 */
export type BlockMetricsDashboardOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly metrics: ReadonlyArray<DashboardMetric>;
  readonly splits?: ReadonlyArray<DashboardSplit> | undefined;
  readonly ranges: ReadonlyArray<BlockRangeOption>;
  /**
   * The range shown. Left out, the block keeps its own, starting at `defaultRange`;
   * then set `status: 'loading'` in `onRangeChange` until that range's figures arrive,
   * so the picker never sits over the last range's figures.
   */
  readonly range?: string | undefined;
  readonly defaultRange?: string | undefined;
  readonly onRangeChange?: ((range: string) => M | undefined) | undefined;
  readonly defaultMetric?: string | undefined;
  readonly onMetricChange?: ((id: string) => M | undefined) | undefined;
  /** Whether the period before shows at first. Defaults to true. */
  readonly defaultCompare?: boolean | undefined;
  /** The file name of the CSV download, without `.csv`. Left out, no download. */
  readonly downloadName?: string | undefined;
  readonly labels?: Partial<BlockMetricsDashboardLabels> | undefined;
};
