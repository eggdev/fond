/** Formatting style for a `StatFlowChart` primary value. */
export type StatFlowFormat = 'currency' | 'compact' | 'decimal' | 'integer';

/** Accent color tone for the card's inline sparkline. */
export type StatFlowTone = 'accent' | 'positive' | 'negative' | 'warning';

/** Public options for both web and native `StatFlowChart`. */
export type StatFlowChartOptions = {
  readonly label: string;
  readonly value: number;
  /** Optional prior period value used to render a signed percentage delta pill. */
  readonly previousValue?: number;
  readonly format?: StatFlowFormat;
  /** Currency symbol when `format === 'currency'`. Defaults to `'$'`. */
  readonly currencySymbol?: string;
  readonly decimals?: number;
  readonly prefix?: string;
  readonly suffix?: string;
  /** Optional leading glyph or icon text (e.g. `'★'`). */
  readonly icon?: string;
  /** Optional inline sparkline values rendered below the metric. */
  readonly sparkline?: ReadonlyArray<number>;
  readonly tone?: StatFlowTone;
  /** Renders the metric value at a larger display scale. */
  readonly emphasized?: boolean;
};

export type StatFlowDemoKey = 'base' | 'shuffle';

export type StatFlowDemoSnapshot = {
  readonly revenue: number;
  readonly previousRevenue: number;
  readonly revenueSparkline: ReadonlyArray<number>;
  readonly visitors: number;
  readonly previousVisitors: number;
  readonly visitorsSparkline: ReadonlyArray<number>;
  readonly rating: number;
  readonly previousRating: number;
  readonly ratingSparkline: ReadonlyArray<number>;
};

export const statFlowDemoDatasets: Readonly<
  globalThis.Record<StatFlowDemoKey, StatFlowDemoSnapshot>
> = {
  base: {
    revenue: 128_400,
    previousRevenue: 112_600,
    revenueSparkline: [92, 98, 104, 101, 112, 119, 124, 128.4],
    visitors: 48_200,
    previousVisitors: 44_900,
    visitorsSparkline: [34, 37, 39, 41, 43, 45, 46.8, 48.2],
    rating: 4.6,
    previousRating: 4.4,
    ratingSparkline: [4.2, 4.3, 4.3, 4.4, 4.5, 4.5, 4.6, 4.6],
  },
  shuffle: {
    revenue: 93_150,
    previousRevenue: 105_400,
    revenueSparkline: [115, 112, 108, 105, 101, 98, 95, 93.15],
    visitors: 1_250_000,
    previousVisitors: 980_000,
    visitorsSparkline: [720, 790, 840, 910, 980, 1090, 1180, 1250],
    rating: 3.8,
    previousRating: 4.1,
    ratingSparkline: [4.3, 4.2, 4.2, 4.1, 4, 3.9, 3.9, 3.8],
  },
};
