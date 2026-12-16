/** One row in a `ComposedChart` dataset. */
export type ComposedDataPoint = {
  readonly date: Date | string | number;
  readonly [key: string]: unknown;
};

/** One bar series in a `ComposedChart`. */
export type ComposedBarSeries = {
  readonly key: string;
  readonly label: string;
  readonly color: string;
};

/** One line series overlaid on top of the bars in a `ComposedChart`. */
export type ComposedLineSeries = {
  readonly key: string;
  readonly label: string;
  readonly color: string;
};

/** Legend row for a `ComposedChart`. */
export type ComposedLegendItem = {
  readonly label: string;
  readonly value: number;
  readonly color: string;
};

/** Public options for both web and native `ComposedChart`. */
export type ComposedChartOptions = {
  readonly title: string;
  readonly data: ReadonlyArray<ComposedDataPoint>;
  readonly bars: ReadonlyArray<ComposedBarSeries>;
  readonly lines: ReadonlyArray<ComposedLineSeries>;
  /** Stack bar series vertically instead of grouping them side by side. */
  readonly stacked?: boolean;
  /** Vertical gap in px between stacked bar segments. Defaults to 2. */
  readonly stackGap?: number;
  /** Changing this value replays the entrance transition. */
  readonly revealSignature?: string;
  /** Legend index across `[...bars, ...lines]` to highlight. */
  readonly legendHoveredIndex?: number | null;
};

export const composedDemoBars: ReadonlyArray<ComposedBarSeries> = [
  { key: 'desktop', label: 'Desktop', color: '#5e6ad2' },
  { key: 'mobile', label: 'Mobile', color: '#34d399' },
];

export const composedDemoLines: ReadonlyArray<ComposedLineSeries> = [
  { key: 'trend', label: 'Trend', color: '#f59e0b' },
];

export const composedDemoData: ReadonlyArray<ComposedDataPoint> = globalThis.Array.from(
  { length: 10 },
  (_, i) => ({
    date: new Date(2025, i, 1),
    desktop: Math.round(300 + Math.sin(i * 0.8) * 90 + i * 14),
    mobile: Math.round(180 + Math.cos(i * 0.6) * 60 + i * 8),
    trend: Math.round(260 + i * 22),
  }),
);

export const composedDemoLegend: ReadonlyArray<ComposedLegendItem> = [
  { label: 'Desktop', value: 2840, color: '#5e6ad2' },
  { label: 'Mobile', value: 1760, color: '#34d399' },
  { label: 'Trend', value: 1200, color: '#f59e0b' },
];
