import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** One month's recurring revenue flows. */
export type RevenueMonth = {
  /** The month as ISO, such as `2026-10`. */
  readonly period: string;
  /** From new accounts. */
  readonly added: number;
  readonly upgrades: number;
  /** From accounts that left or moved down, as a positive amount. */
  readonly lost: number;
};

/** The words of the block, with English defaults. A template fills its `{name}` slots. */
export type BlockRevenueExplorerLabels = BlockStatusLabels & {
  readonly range: string;
  readonly rangeMonths: string;
  readonly custom: string;
  /** The state for fewer billed months than the explorer draws. */
  readonly shortTitle: string;
  /** Its help: `{n}` is the months it needs. */
  readonly shortHelp: string;
  readonly window: string;
  readonly latest: string;
  readonly since: string;
  readonly addedPerMonth: string;
  readonly lostPerMonth: string;
  readonly noEarlier: string;
  readonly periodBefore: string;
  readonly series: string;
  readonly new: string;
  readonly upgrades: string;
  readonly lost: string;
  readonly earlier: string;
  readonly grew: string;
  readonly fell: string;
  readonly summary: string;
  readonly chart: string;
  readonly net: string;
  readonly monthsShown: string;
  readonly startOfRange: string;
  readonly endOfRange: string;
};

export const revenueExplorerLabels: BlockRevenueExplorerLabels = {
  ...BlockAnalytics.blockStatusLabels,
  range: 'Range',
  rangeMonths: '{n}M',
  custom: 'Custom',
  shortTitle: 'Not enough history yet',
  shortHelp: 'Revenue shows here once {n} months are billed.',
  window: '{from} to {to}, {n} months',
  latest: 'Latest month',
  since: 'since {month}',
  addedPerMonth: 'Added per month',
  lostPerMonth: 'Lost per month',
  noEarlier: 'No earlier months',
  periodBefore: 'on the period before',
  series: 'Series',
  new: 'New',
  upgrades: 'Upgrades',
  lost: 'Lost',
  earlier: 'Show earlier months',
  grew: 'Revenue grew from {from} to {to}.',
  fell: 'Revenue fell from {from} to {to}.',
  summary:
    'Over {n} months, new accounts added {added}, upgrades added {upgrades}, and {lost} was lost.',
  chart: 'Monthly revenue flows, {from} to {to}.',
  net: 'Net {amount}',
  monthsShown: 'Months shown',
  startOfRange: 'Start of range',
  endOfRange: 'End of range',
};

/**
 * The options of `BlockRevenueExplorer`: recurring revenue month by month as
 * new, upgrade and lost flows, with a brush to pick the months shown. The
 * caller owns the months; the window, the series shown and the earlier-months
 * line stay inside. Web and native take the same shape.
 */
export type BlockRevenueExplorerOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  /** Recurring revenue before the first month. */
  readonly startingMrr: number;
  /** At least three months, oldest first. */
  readonly months: ReadonlyArray<RevenueMonth>;
  /** An ISO 4217 code, such as `USD`. */
  readonly currency: string;
  /** The months picked at first, from the latest back. Defaults to 12. */
  readonly defaultMonths?: number | undefined;
  /** The window changed: its first and last month as ISO. */
  readonly onWindowChange?:
    | ((window: { readonly from: string; readonly to: string }) => M | undefined)
    | undefined;
  readonly labels?: Partial<BlockRevenueExplorerLabels> | undefined;
};
