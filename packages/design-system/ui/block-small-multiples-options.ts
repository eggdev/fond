import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** One small chart: a value per period, as many as `periods`. Its color is its slot, in the order given. */
export type SmallMultiplesSeries = {
  readonly id: string;
  readonly name: string;
  readonly values: ReadonlyArray<number>;
};

/** The words of the block, with English defaults. A template fills `{date}` and `{pct}`. */
export type BlockSmallMultiplesLabels = BlockStatusLabels & {
  readonly sortBy: string;
  readonly latest: string;
  readonly growth: string;
  readonly name: string;
  readonly scale: string;
  readonly ownScale: string;
  readonly sharedScale: string;
  readonly dimFlat: string;
  readonly up: string;
  readonly down: string;
  /** After a change, for a screen reader: `Up 29.8% over the period`. */
  readonly overPeriod: string;
  readonly latestPeriod: string;
  readonly periodOf: string;
  readonly total: string;
  readonly previous: string;
  readonly next: string;
  readonly keysHelp: string;
  readonly flatNote: string;
};

export const smallMultiplesLabels: BlockSmallMultiplesLabels = {
  ...BlockAnalytics.blockStatusLabels,
  sortBy: 'Sort by',
  latest: 'Latest',
  growth: 'Growth',
  name: 'Name',
  scale: 'Scale',
  ownScale: 'Own scale',
  sharedScale: 'Shared scale',
  dimFlat: 'Dim flat trends',
  up: 'Up',
  down: 'Down',
  overPeriod: 'over the period',
  latestPeriod: 'Latest week {date}',
  periodOf: 'Week of {date}',
  total: 'Total',
  previous: 'Previous week',
  next: 'Next week',
  keysHelp: 'Use the arrow keys to move a week in every chart.',
  flatNote: 'Flat means a change of less than {pct} over the period.',
};

/**
 * The options of `BlockSmallMultiples`: one small chart per series, sharing
 * a crosshair, a sort, an own or shared scale and flat-trend dimming. The
 * caller owns the series. Web and native take the same shape.
 */
export type BlockSmallMultiplesOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly series: ReadonlyArray<SmallMultiplesSeries>;
  /** The first day of each period, as ISO dates, as long as each series. */
  readonly periods: ReadonlyArray<string>;
  /** What the grid is, for a screen reader: `Weekly bookings at eight clinics`. */
  readonly gridLabel: string;
  /** The legend of a series' line and of the dashed total: `Clinic`, `All clinics, scaled to fit`. */
  readonly seriesLabel: string;
  readonly totalLabel: string;
  /** A change under this share, in percent, counts as flat. Defaults to 4. */
  readonly flatBelow?: number | undefined;
  readonly defaultSort?: 'latest' | 'growth' | 'name' | undefined;
  readonly defaultScale?: 'own' | 'shared' | undefined;
  readonly defaultDimFlat?: boolean | undefined;
  readonly labels?: Partial<BlockSmallMultiplesLabels> | undefined;
};
