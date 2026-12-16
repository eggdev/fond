/** A series of an advanced line or area chart: its data key and its color (hex, so native can draw it). */
export type AdvancedSeries = {
  readonly key: string;
  readonly color: string;
};

/** A row of the legend under an advanced line or area chart. */
export type AdvancedSeriesLegendItem = {
  readonly label: string;
  readonly value: number;
  readonly color: string;
};

export type AdvancedSeriesChartOptions = {
  /** `line` draws natural curves; `area` draws monotone curves over a fading fill. */
  readonly kind: 'line' | 'area';
  /** What the chart shows, for assistive technology. */
  readonly title: string;
  /** One row per day. Each row has a date under `xKey` and a number under each series key. */
  readonly data: ReadonlyArray<Readonly<globalThis.Record<string, unknown>>>;
  /** The key of each row's date. Default: `date`. */
  readonly xKey?: string;
  readonly series: ReadonlyArray<AdvancedSeries>;
  /** The legend row being hovered: every other series dims. */
  readonly legendHoveredIndex?: number | null;
};

export type AdvancedSeriesLegendOptions<M> = {
  readonly items: ReadonlyArray<AdvancedSeriesLegendItem>;
  readonly hoveredIndex?: number | null;
  /** The message for a row being hovered, focused or pressed, or `null` once it is left. */
  readonly onHoverChange?: (index: number | null) => M;
};
