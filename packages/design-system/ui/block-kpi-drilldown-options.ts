import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';
import type { BlockRangeOption } from '@repo/design-system/ui/block-range-picker-options';

/** One part of a metric's total, such as a clinic, this period and the period before. */
export type KpiBreakdownRow = {
  readonly id: string;
  readonly name: string;
  readonly now: number;
  readonly was: number;
};

/** One metric of the range shown: a value per day, the same days before, and its parts. */
export type KpiMetric = {
  readonly id: string;
  readonly label: string;
  /** Which way is good: more bookings, fewer cancellations. It picks the delta's role. */
  readonly good: 'up' | 'down';
  /** Each day of the range, as an ISO date such as `2026-10-31`. */
  readonly dates: ReadonlyArray<string>;
  /** A value per day of the range. */
  readonly current: ReadonlyArray<number>;
  /** A value per day of the period before, as long as the range. */
  readonly before: ReadonlyArray<number>;
  readonly breakdown: ReadonlyArray<KpiBreakdownRow>;
};

/** The words of the block's affordances and table, with English defaults. */
export type BlockKpiDrilldownLabels = BlockStatusLabels & {
  readonly range: string;
  readonly showBefore: string;
  readonly close: string;
  /** What a screen reader hears on a tile, after its figures. */
  readonly openDetail: string;
  /** After a tile's delta. */
  readonly vsBefore: string;
  /** The badge when there was nothing before to compare against. */
  readonly noBefore: string;
  /** Around the total of the period before: `vs 5,155 before`. */
  readonly vs: string;
  readonly before: string;
  /** Between a metric and its peak day: `Bookings peaked on Monday, Oct 6.` */
  readonly peakedOn: string;
  readonly thisPeriod: string;
  readonly periodBefore: string;
  readonly change: string;
  readonly share: string;
};

export const kpiDrilldownLabels: BlockKpiDrilldownLabels = {
  ...BlockAnalytics.blockStatusLabels,
  range: 'Range',
  showBefore: 'Show period before',
  close: 'Close',
  openDetail: 'Open the detail view',
  vsBefore: 'vs before',
  noBefore: 'New',
  vs: 'vs',
  before: 'before',
  peakedOn: 'peaked on',
  thisPeriod: 'This period',
  periodBefore: 'Period before',
  change: 'Change',
  share: 'Share of total',
};

/**
 * The options of `BlockKpiDrilldown`: a tile per metric with its total, its
 * change and a sparkline; a tile opens a chart of the range against the period
 * before and a table of its parts. The caller owns the metrics and answers
 * `onRangeChange`. Web and native take the same shape.
 */
export type BlockKpiDrilldownOptions<M> = BlockStatusOptions<M> & {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  /** Under the title, such as the dates of the range: `Oct 2 to Oct 31, five clinics`. */
  readonly subtitle?: string | undefined;
  readonly metrics: ReadonlyArray<KpiMetric>;
  readonly ranges: ReadonlyArray<BlockRangeOption>;
  /** The range shown. Left out, the block keeps its own, starting at `defaultRange`. */
  readonly range?: string | undefined;
  readonly defaultRange?: string | undefined;
  readonly onRangeChange?: ((range: string) => M | undefined) | undefined;
  /** A metric's detail opened, so the caller can load its parts. */
  readonly onMetricOpen?: ((id: string) => M | undefined) | undefined;
  /** The heading of the parts table, such as `By clinic`. */
  readonly breakdownTitle: string;
  /** The column of part names, such as `Clinic`. */
  readonly breakdownLabel: string;
  /** The total row, such as `All clinics`. */
  readonly breakdownTotalLabel: string;
  /** Whether the period before shows at first. Defaults to true. */
  readonly defaultShowBefore?: boolean | undefined;
  readonly labels?: Partial<BlockKpiDrilldownLabels> | undefined;
};
