import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';
import type { BlockRangeOption } from '@repo/design-system/ui/block-range-picker-options';

/** One metric, a value per week, oldest first. */
export type ExplorerMetric = {
  readonly id: string;
  /** In the picker and the tooltip: `Bookings`. */
  readonly label: string;
  /** Over the chart: `Bookings by week`. */
  readonly title: string;
  readonly values: ReadonlyArray<number>;
  /** A count, or a share in percent; a share's change reads in points. */
  readonly kind: 'count' | 'share';
  /** Which way is good. It picks the change's role. */
  readonly good: 'up' | 'down';
};

/** The words of the block, with English defaults. A template fills its `{name}` slots. */
export type BlockMetricExplorerLabels = BlockStatusLabels & {
  readonly range: string;
  readonly metric: string;
  readonly chartHelp: string;
  /** The chart, for a screen reader on native: `Bookings by week chart`. */
  readonly chartName: string;
  readonly weekOf: string;
  readonly pinned: string;
  readonly none: string;
  readonly pinHint: string;
  readonly clearPin: string;
  readonly selected: string;
  readonly thisWeek: string;
  readonly hoveredWeek: string;
  readonly latest: string;
  readonly difference: string;
  readonly differenceHint: string;
  readonly pinnedItself: string;
  readonly fromPinned: string;
  readonly clickToPin: string;
  readonly thisIsPinned: string;
  readonly points: string;
};

export const metricExplorerLabels: BlockMetricExplorerLabels = {
  ...BlockAnalytics.blockStatusLabels,
  range: 'Range',
  metric: 'Metric',
  chartHelp: '{title}. Arrow keys read each week, Enter pins the week, Escape clears the pin.',
  chartName: '{title} chart',
  weekOf: 'Week of {date}',
  pinned: 'Pinned',
  none: 'None',
  pinHint: 'Click a week on the chart, or press Enter on it, to pin it.',
  clearPin: 'Clear pin',
  selected: 'Selected weeks',
  thisWeek: 'This week',
  hoveredWeek: 'Hovered week',
  latest: ', the latest',
  difference: 'Difference',
  differenceHint: 'Pin a week to see how far the figure moved from it.',
  pinnedItself: 'The pinned week itself',
  fromPinned: 'from the pinned week',
  clickToPin: 'Click to pin this week',
  thisIsPinned: 'This is the pinned week',
  points: '{n} pts',
};

/**
 * The options of `BlockMetricExplorer`: weekly metrics on a line chart, where
 * pinning a week compares any other week against it. The caller owns the
 * values; the range shown, the metric picked and the pin stay inside. Web and
 * native take the same shape.
 */
export type BlockMetricExplorerOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly metrics: ReadonlyArray<ExplorerMetric>;
  /** The first day of the first week, as ISO: `2025-11-02`. */
  readonly start: string;
  /** How many of the latest weeks to show; each value is a count of weeks. */
  readonly ranges: ReadonlyArray<BlockRangeOption>;
  readonly defaultRange?: string | undefined;
  readonly defaultMetric?: string | undefined;
  readonly onRangeChange?: ((range: string) => M | undefined) | undefined;
  readonly onMetricChange?: ((metric: string) => M | undefined) | undefined;
  readonly labels?: Partial<BlockMetricExplorerLabels> | undefined;
};
