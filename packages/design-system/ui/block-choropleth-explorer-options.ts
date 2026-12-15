import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** A figure the map can show. */
export type ChoroplethMetric = {
  readonly id: string;
  readonly label: string;
  /** A whole count, a share in percent, or a number with one decimal. */
  readonly kind: 'count' | 'percent' | 'decimal';
  /** Wraps a decimal, such as `{n} days`. */
  readonly unit?: string | undefined;
  /** Over the ranked list: `Bookings by region`. */
  readonly listTitle: string;
  /** Under the title while this figure shows, as the caller words it. */
  readonly summary: string;
};

/** A place with a value per metric id. */
export type ChoroplethPlace = {
  readonly id: string;
  readonly name: string;
  readonly values: Readonly<globalThis.Record<string, number>>;
};

/** A region: its hexagon's column and row on the grid, and the places inside it. */
export type ChoroplethRegion = ChoroplethPlace & {
  /** Half steps offset alternate rows: `2.5`. */
  readonly col: number;
  readonly row: number;
  readonly places: ReadonlyArray<ChoroplethPlace>;
};

/** The words of the block, with English defaults. A template fills its `{name}` slots. */
export type BlockChoroplethExplorerLabels = BlockStatusLabels & {
  readonly metric: string;
  readonly allRegions: string;
  readonly ranked: string;
  readonly place: string;
  readonly region: string;
  readonly highestLowest: string;
  readonly step: string;
  readonly stepOne: string;
  readonly scaleHelp: string;
  readonly listHelp: string;
  readonly opened: string;
  /** A row of the ranked list, for a screen reader on native. */
  readonly row: string;
};

export const choroplethExplorerLabels: BlockChoroplethExplorerLabels = {
  ...BlockAnalytics.blockStatusLabels,
  metric: 'Figure on the map',
  allRegions: 'All regions',
  ranked: 'Ranked {rank} of {count} for {metric}',
  place: 'Place',
  region: 'Region',
  highestLowest: '{highest} is highest, {lowest} lowest.',
  step: 'From {from} to {to}, {count} regions',
  stepOne: 'From {from} to {to}, 1 region',
  scaleHelp: 'Scale. A stronger color is higher. Press a step to pick out its regions.',
  listHelp:
    'Regions by figure, highest first. Use the arrow keys to walk the regions and Enter to open one.',
  opened: '{name}: {value}, ranked {rank} of {count} for {metric}.',
  row: '{name}: {value}, ranked {rank} of {count}',
};

/**
 * The options of `BlockChoroplethExplorer`: regions on a hex map shaded by the
 * metric picked, a ranked list beside it, and a region's places when it opens.
 * The caller owns the figures. Web and native take the same shape.
 */
export type BlockChoroplethExplorerOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  readonly regions: ReadonlyArray<ChoroplethRegion>;
  readonly metrics: ReadonlyArray<ChoroplethMetric>;
  readonly defaultMetric?: string | undefined;
  readonly onMetricChange?: ((metric: string) => M | undefined) | undefined;
  /** A region opened, so the caller can load its places. */
  readonly onRegionOpen?: ((region: string) => M | undefined) | undefined;
  readonly labels?: Partial<BlockChoroplethExplorerLabels> | undefined;
};
