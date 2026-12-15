/** The cartesian charts' options: the caller's rows and fields; the chart owns hover, size and motion. */

/** A categorical slot of theme.css: the chart reads `data-N-fill` and `data-N-ink`. */
export type DataToken = `data-${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`;

/** One row of chart data: the category under `xKey` and a number under each series key. */
export type ChartRow = Readonly<globalThis.Record<string, string | number>>;

/** One plotted field of the rows. Give each series a fixed token, never one by rank. */
export type ChartSeries = {
  /** The row field that holds the series' numbers. */
  readonly key: string;
  /** The name in the legend, the tooltip and the data table. */
  readonly label: string;
  readonly token: DataToken;
};

export type ChartStatus = 'ready' | 'loading' | 'error';

/** The words of the chart's generic affordances, with English defaults. */
export type ChartLabels = {
  /** The retry button of the error state. Default `Retry`. */
  readonly retry?: string;
  /** Spoken while the data loads. Default `Loading chart`. */
  readonly loading?: string;
  /** Spoken before the screen-reader data table. Default `Chart data`. */
  readonly table?: string;
  /** The error state's sentence when the caller passes no `errorMessage`. Default `The chart did not load. Try again in a moment.` */
  readonly error?: string;
  /** The table's category column. Default `Category`. */
  readonly category?: string;
  /** The sentence a screen reader hears first. Default: the kind, the series and the span. */
  readonly summary?: string;
};

/** The note under the plot: a trend line with an arrow, and a muted note. */
export type ChartFooter = {
  readonly trend?: string;
  readonly trendDirection?: 'up' | 'down';
  readonly note?: string;
};

/** How the hover tooltip marks each series and what heads it. */
export type ChartTooltipOptions = {
  /** The series marker beside each value. Default `dot`. */
  readonly indicator?: 'dot' | 'line' | 'dashed' | 'none';
  /** A fixed heading, or `false` for none. Default: the hovered category. */
  readonly heading?: string | false;
};

/** The options every cartesian chart shares. */
export type CartesianChartOptions<M> = {
  readonly key: string;
  /** The card title and the chart's accessible name. */
  readonly title: string;
  readonly description?: string;
  readonly footer?: ChartFooter;
  /** `card` (default) frames the chart with its title; `none` draws the plot alone and names it with `title`. */
  readonly frame?: 'card' | 'none';
  readonly data: ReadonlyArray<ChartRow>;
  /** The row field of each category. */
  readonly xKey: string;
  /** The fields to plot, at most nine. */
  readonly series: ReadonlyArray<ChartSeries>;
  /** Formats numbers. Default: `Intl.NumberFormat(locale)`. */
  readonly locale?: string;
  readonly formatValue?: (value: number) => string;
  /** The category as the tooltip, the table and the summary say it. Default: as written. */
  readonly formatCategory?: (category: string) => string;
  /** The category as the axis prints it. Default: `formatCategory`. */
  readonly formatTick?: (category: string) => string;
  /** Default true. */
  readonly grid?: boolean;
  /** The category axis. Default true. */
  readonly categoryAxis?: boolean;
  /** The value axis with its numbers. Default false. */
  readonly valueAxis?: boolean;
  /** A legend of the series under the plot. Default false. */
  readonly legend?: boolean;
  /** `false` turns the hover tooltip off. */
  readonly tooltip?: ChartTooltipOptions | false;
  /** The top of the value scale. Default: a round number above the highest value. */
  readonly max?: number;
  /** The plot height in px. Default: a 16:9 plot. */
  readonly height?: number;
  /** The hovered category, controlled. `null` for none. */
  readonly hoveredIndex?: number | null;
  readonly onHoverChange?: (index: number | null) => M;
  /**
   * The one series to show, with a picker of every series and its total in the
   * header. The caller owns the choice.
   */
  readonly activeSeries?: string;
  readonly onActiveSeriesChange?: (key: string) => M;
  /**
   * Periods the caller can show, as chips in the header, such as the last 7
   * days. The caller owns the choice and passes the rows of that period.
   */
  readonly ranges?: ReadonlyArray<{ readonly value: string; readonly label: string }>;
  readonly range?: string;
  readonly onRangeChange?: (value: string) => M;
  readonly status?: ChartStatus;
  /** What went wrong and what to do, shown in the error state. Default: `labels.error`. */
  readonly errorMessage?: string;
  readonly onRetry?: M;
  /** What the chart says when `data` is empty. */
  readonly emptyMessage: string;
  /** The one next step from the empty state, such as widening the range. */
  readonly emptyAction?: { readonly label: string; readonly onPress: M };
  readonly labels?: ChartLabels;
};

export type BarChartOptions<M> = CartesianChartOptions<M> & {
  /** `grouped` (default) sets the series side by side; `stacked` piles them. */
  readonly variant?: 'grouped' | 'stacked';
  /** `vertical` (default) bars rise; `horizontal` bars run along the categories. */
  readonly orientation?: 'vertical' | 'horizontal';
  /** Prints each value beside its bar. */
  readonly valueLabels?: boolean;
  /** A row field that holds a DataToken, to color each category of a one-series chart. */
  readonly colorKey?: string;
  /** The token of a bar below zero. Default: the series token. */
  readonly negativeToken?: DataToken;
  /** One category drawn with an outline, such as the current period. */
  readonly selectedIndex?: number;
  /** The corner radius in px. Default 8, 4 for stacked or grouped series. */
  readonly radius?: number;
};

/** How a line or an area runs between its points. */
export type ChartCurve = 'natural' | 'monotone' | 'linear' | 'step';

export type LineChartOptions<M> = CartesianChartOptions<M> & {
  /** Default `natural`. */
  readonly curve?: ChartCurve;
  /** A mark on each point. */
  readonly dots?: boolean;
  /** Prints each point's value, or its category, above it, for the first series. */
  readonly pointLabels?: 'none' | 'value' | 'category';
  /** A row field that holds a DataToken, to color each point. */
  readonly colorKey?: string;
};

export type AreaChartOptions<M> = CartesianChartOptions<M> & {
  /** Default `natural`. */
  readonly curve?: ChartCurve;
  /** `stacked` (default) piles the series; `expanded` makes each category's piles fill the height as shares. */
  readonly variant?: 'stacked' | 'expanded';
  /** The fill fades toward the baseline. */
  readonly gradient?: boolean;
};
