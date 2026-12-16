import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** One row: a value per day, from `start`. Its gap is against its own average. */
export type HorizonSeriesInput = {
  readonly id: string;
  readonly name: string;
  readonly values: ReadonlyArray<number>;
};

/**
 * The words of the block, with English defaults. A template fills `{n}`,
 * `{total}`, `{pct}`, `{date}`, `{name}`, `{value}`, `{unit}` and `{gap}`.
 */
export type BlockHorizonChartLabels = BlockStatusLabels & {
  readonly sort: string;
  readonly sortBy: string;
  readonly name: string;
  readonly peak: string;
  readonly latest: string;
  readonly bands: string;
  readonly bandsLabel: string;
  readonly above: string;
  readonly below: string;
  readonly againstAverage: string;
  readonly atAverage: string;
  readonly aboveBy: string;
  readonly belowBy: string;
  readonly aboveCount: string;
  readonly summary: string;
  readonly keysHelp: string;
};

export const horizonChartLabels: BlockHorizonChartLabels = {
  ...BlockAnalytics.blockStatusLabels,
  sort: 'Sort',
  sortBy: 'Sort rows by',
  name: 'Name',
  peak: 'Peak',
  latest: 'Latest',
  bands: 'Bands',
  bandsLabel: 'Number of bands',
  above: 'Above',
  below: 'Below',
  againstAverage: 'Against its average',
  atAverage: 'at its average',
  aboveBy: '{pct} above',
  belowBy: '{pct} below',
  aboveCount: '{n} of {total} above their average',
  summary: '{date}: {n} of {total} above their average. Highest: {high}. Lowest: {low}.',
  keysHelp:
    'Left and right move one day, Shift with an arrow moves a week, and up and down choose a row.',
};

/**
 * The options of `BlockHorizonChart`: one horizon strip per series, each day
 * against the series' own average, with a shared cursor. The caller owns the
 * series. Web and native take the same shape.
 */
export type BlockHorizonChartOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly series: ReadonlyArray<HorizonSeriesInput>;
  /** The first day of the series, as an ISO date such as `2026-08-09`. */
  readonly start: string;
  /** What a value counts, such as `bookings`. */
  readonly unit: string;
  /** The column of row names, such as `Type`. */
  readonly seriesLabel: string;
  /** What the strips are, for a screen reader: `Daily bookings for twelve appointment types`. */
  readonly gridLabel: string;
  readonly defaultSort?: 'name' | 'peak' | 'latest' | undefined;
  readonly defaultBands?: 1 | 2 | 3 | 4 | undefined;
  readonly labels?: Partial<BlockHorizonChartLabels> | undefined;
};
