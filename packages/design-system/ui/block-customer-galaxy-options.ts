import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** An account's health; its dot takes the status role. */
export type AccountStatus = 'healthy' | 'steady' | 'risk' | 'leaving';

/** One account: its monthly revenue sizes its dot. */
export type GalaxyAccount = {
  readonly id: string;
  readonly name: string;
  readonly revenue: number;
  readonly status: AccountStatus;
  /** The account's value in each grouping, by grouping id: `{ plan: 'Team' }`. */
  readonly groups: Readonly<globalThis.Record<string, string>>;
};

/** A way to cluster the accounts, such as by plan, with its values in order. */
export type GalaxyGrouping = {
  readonly id: string;
  readonly label: string;
  readonly values: ReadonlyArray<{
    readonly id: string;
    readonly label: string;
    /** A value that is itself a health takes its status role for its cluster. */
    readonly status?: AccountStatus | undefined;
  }>;
};

/** The words of the block, with English defaults. A template fills its `{name}` slots. */
export type BlockCustomerGalaxyLabels = BlockStatusLabels & {
  readonly group: string;
  readonly all: string;
  readonly healthy: string;
  readonly steady: string;
  readonly risk: string;
  readonly leaving: string;
  readonly oneCloud: string;
  readonly clusters: string;
  readonly cluster: string;
  readonly account: string;
  readonly groupBy: string;
  readonly sizeLegend: string;
  readonly stageHelp: string;
  readonly hint: string;
  readonly touchHint: string;
  readonly view: string;
  readonly zoomOut: string;
  readonly zoomIn: string;
  readonly fit: string;
  readonly revenue: string;
  readonly accounts: string;
  readonly rankBy: string;
  readonly rankRevenue: string;
  readonly clustersRanked: string;
  readonly rankRow: string;
  readonly largest: string;
  readonly largestIn: string;
  readonly accountRow: string;
};

export const customerGalaxyLabels: BlockCustomerGalaxyLabels = {
  ...BlockAnalytics.blockStatusLabels,
  group: 'Group by',
  all: 'All',
  healthy: 'Healthy',
  steady: 'Steady',
  risk: 'At risk',
  leaving: 'Leaving',
  oneCloud: '{count} accounts in one cloud.',
  clusters: '{count} accounts in {clusters} clusters by {group}.',
  cluster:
    '{name}: {count} accounts, {revenue} a month. Up and down step through its largest accounts.',
  account: '{name}: {revenue} a month, {status}.',
  groupBy: 'Group accounts by:',
  sizeLegend: 'Size shows monthly revenue',
  stageHelp:
    'Account map. Left and right fly between clusters, up and down step through accounts, plus and minus zoom, Escape goes back.',
  hint: 'Drag to turn, click a cluster to fly in.',
  touchHint: 'Drag to turn, tap a cluster to fly in.',
  view: 'View',
  zoomOut: 'Zoom out',
  zoomIn: 'Zoom in',
  fit: 'Show every account',
  revenue: 'Monthly revenue',
  accounts: 'Accounts',
  rankBy: 'Rank by',
  rankRevenue: 'Revenue',
  clustersRanked: 'Clusters ranked',
  rankRow: '{name} {revenue} a month, {count} accounts',
  largest: 'Largest accounts in {name}',
  largestIn: 'Largest in {name}',
  accountRow: '{name}, {revenue} a month, {status}',
};

/**
 * The options of `BlockCustomerGalaxy`: every account as a dot sized by its
 * revenue and colored by its health, clustered by the grouping picked. Fly
 * into a cluster, then step through its largest accounts. The caller owns the
 * accounts. Web and native take the same shape.
 */
export type BlockCustomerGalaxyOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly accounts: ReadonlyArray<GalaxyAccount>;
  readonly groupings: ReadonlyArray<GalaxyGrouping>;
  /** An ISO 4217 code, such as `USD`. */
  readonly currency: string;
  /** A grouping id, or `all`. */
  readonly defaultGroup?: string | undefined;
  readonly onGroupChange?: ((group: string) => M | undefined) | undefined;
  /** An account picked, so the caller can open it. */
  readonly onAccountOpen?: ((account: string) => M | undefined) | undefined;
  readonly labels?: Partial<BlockCustomerGalaxyLabels> | undefined;
};
