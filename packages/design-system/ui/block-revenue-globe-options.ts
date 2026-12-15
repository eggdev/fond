import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels, BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** A region of the world; its cities take its categorical slot, in the order given. */
export type GlobeRegion = { readonly id: string; readonly label: string };

/** A city payments come from, at its longitude and latitude. */
export type GlobeCity = {
  readonly id: string;
  readonly name: string;
  readonly lon: number;
  readonly lat: number;
  /** A region id. */
  readonly region: string;
};

/** One payment: its city id, when it arrived in minutes after midnight, and its amount. */
export type GlobePayment = { readonly city: string; readonly at: number; readonly amount: number };

/** The words of the block, with English defaults. A template fills its `{name}` slots. */
export type BlockRevenueGlobeLabels = BlockStatusLabels & {
  readonly live: string;
  readonly replay: string;
  readonly replayToday: string;
  readonly pause: string;
  readonly resume: string;
  readonly globeHelp: string;
  readonly hint: string;
  readonly touchHint: string;
  readonly zoomOut: string;
  readonly zoomIn: string;
  readonly fit: string;
  readonly revenue: string;
  readonly payments: string;
  readonly topCities: string;
  readonly allCities: string;
  readonly cityRow: string;
  readonly hours: string;
  readonly leading: string;
  readonly selected: string;
  readonly none: string;
};

export const revenueGlobeLabels: BlockRevenueGlobeLabels = {
  ...BlockAnalytics.blockStatusLabels,
  live: 'Live',
  replay: 'Replay',
  replayToday: 'Replay today',
  pause: 'Pause rotation',
  resume: 'Resume rotation',
  globeHelp: 'Globe of payments. Arrows spin it, Escape clears the chosen city.',
  hint: 'Drag to turn, click a city to look at it.',
  touchHint: 'Drag to turn, tap a city to look at it.',
  zoomOut: 'Zoom out',
  zoomIn: 'Zoom in',
  fit: 'Show the whole globe',
  revenue: 'Revenue today',
  payments: 'Payments',
  topCities: 'Top six cities by revenue',
  allCities: 'All {count} cities',
  cityRow: '{revenue}, {count}',
  hours: 'Revenue by hour',
  leading: '{city} has sent the most so far. {revenue} by {time}.',
  selected: '{city} selected. {revenue} from {count} payments by {time}.',
  none: 'No payments yet at {time}.',
};

/**
 * The options of `BlockRevenueGlobe`: a day of payments arriving at a head
 * office, on a globe that turns, with the running total, the top cities and
 * revenue by hour. Replay walks the day again. The caller owns the payments.
 * Web and native take the same shape.
 */
export type BlockRevenueGlobeOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly regions: ReadonlyArray<GlobeRegion>;
  readonly cities: ReadonlyArray<GlobeCity>;
  readonly payments: ReadonlyArray<GlobePayment>;
  readonly headOffice: { readonly name: string; readonly lon: number; readonly lat: number };
  /** The time of day the payments run to, in minutes after midnight. */
  readonly now: number;
  /** An ISO 4217 code, such as `USD`. */
  readonly currency: string;
  readonly onCitySelect?: ((city: string) => M | undefined) | undefined;
  readonly labels?: Partial<BlockRevenueGlobeLabels> | undefined;
};
