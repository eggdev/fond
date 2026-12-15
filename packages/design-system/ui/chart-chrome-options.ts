import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** The three chart chrome demos: the cursor tooltip, the hover legend and the progress legend. */
export const chartChromeNames = [
  'charts-cursor-tooltip',
  'charts-legend-hover',
  'charts-legend-progress',
] as const;
export type ChartChromeName = (typeof chartChromeNames)[number];

export type ChartChromeCardOptions = {
  readonly name: ChartChromeName;
};

/** The dark Linear chart palette. Each color keeps 3:1 against the surface, as WCAG 1.4.11 asks of a graphic. */
export const chartColors = ['#5e6ad2', '#26b5ce', '#f2994a', '#bb87fc'] as const;

/** A neutral role that each platform reads from its own theme, or a hex series color. */
export type Paint =
  | 'line'
  | 'lineStrong'
  | 'fg'
  | 'fgMuted'
  | 'hover'
  | 'surface'
  | 'none'
  | `#${string}`;

export type LegendIcon =
  | 'square'
  | 'circle'
  | 'diamond'
  | 'triangle'
  | 'cross'
  | 'star'
  | 'wye'
  | 'line';

/** A series of a mini chart. */
export type MiniSeries = {
  readonly key: string;
  readonly label: string;
  readonly color: `#${string}`;
  readonly kind: 'line' | 'area' | 'bar';
  readonly curve?: 'linear' | 'monotone' | 'natural';
  readonly stackId?: string;
  /** Not drawn, but still listed by a legend. */
  readonly hidden?: boolean;
  /** The radius of a dot on each point; no dots when absent. */
  readonly dots?: number;
  readonly width?: number;
  /** The corner radius of a bar. */
  readonly radius?: number;
  readonly icon?: LegendIcon;
  /** The legend name, when it differs from the label. */
  readonly name?: string;
};

export type AxisLabelPosition =
  | 'center'
  | 'insideBottom'
  | 'insideBottomRight'
  | 'insideLeft'
  | 'insideRight'
  | 'insideTop'
  | 'left'
  | 'top';

export type AxisLabel = {
  readonly text: string;
  readonly position: AxisLabelPosition;
  readonly angle?: number;
  readonly offset?: number;
};

export type MiniAxis = {
  readonly dataKey?: string;
  readonly hide?: boolean;
  readonly orientation?: 'top' | 'bottom' | 'left' | 'right';
  /** The height of a horizontal axis or the width of a vertical one. */
  readonly size: number;
  readonly tickLine?: boolean;
  readonly axisLine?: boolean;
  readonly tickMargin?: number;
  /** Label every nth tick. Default: 1. */
  readonly every?: number;
  readonly format?: (value: string | number) => string;
  readonly label?: AxisLabel;
};

export type MiniChartSpec = {
  readonly id: string;
  /** What the chart shows, for assistive technology. */
  readonly title: string;
  readonly desc?: string;
  readonly width: number;
  readonly height: number;
  readonly margin: {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
  };
  /** `vertical` lays the bars along the x axis, with the categories down the y axis. */
  readonly layout?: 'horizontal' | 'vertical';
  readonly data: ReadonlyArray<Readonly<globalThis.Record<string, string | number>>>;
  readonly x: MiniAxis;
  readonly y: MiniAxis;
  readonly grid: { readonly horizontal?: boolean; readonly vertical?: boolean };
  readonly series: ReadonlyArray<MiniSeries>;
};

/** What a chart shows right now: the inspected row, the legend series in focus and the series hidden by a click. */
export type MiniState = {
  readonly hovered: number;
  readonly active: string;
  readonly hidden: ReadonlyArray<string>;
};

export type MiniPath = {
  readonly key: string;
  readonly d: string;
  readonly fill: Paint;
  readonly stroke: Paint;
  readonly strokeWidth: number;
  readonly opacity: number;
  readonly fillOpacity: number;
  readonly dash: boolean;
};

export type MiniText = {
  readonly key: string;
  readonly x: number;
  /** The vertical center of the text. */
  readonly y: number;
  readonly text: string;
  readonly anchor: 'start' | 'middle' | 'end';
  /** Degrees, turned about `x` and `y`. */
  readonly angle: number;
  readonly paint: Paint;
};

/** The area of one row or slice that a pointer, a touch or a screen reader inspects. */
export type MiniColumn = {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly label: string;
};

export type MiniScene = {
  readonly id: string;
  readonly title: string;
  readonly desc: string;
  readonly width: number;
  readonly height: number;
  readonly paths: ReadonlyArray<MiniPath>;
  readonly texts: ReadonlyArray<MiniText>;
  readonly columns: ReadonlyArray<MiniColumn>;
};

export type MiniTooltip = {
  readonly label: string;
  readonly rows: ReadonlyArray<{
    readonly key: string;
    readonly name: string;
    readonly value: string;
    readonly color: string;
  }>;
};

export const idleMiniState: MiniState = { hovered: -1, active: '', hidden: [] };

/** A row of a legend: its label, its figure and the maximum its progress bar measures it against. */
export type ChartLegendItem = {
  readonly label: string;
  readonly value: number;
  readonly maxValue?: number;
  readonly color: string;
};

export type CursorCell = { readonly name: string; readonly visits: number };

export const cursorCells: ReadonlyArray<CursorCell> = [
  { name: 'North', visits: 1240 },
  { name: 'South', visits: 860 },
  { name: 'East', visits: 1530 },
  { name: 'West', visits: 470 },
];

export const hoverLegendItems: ReadonlyArray<ChartLegendItem> = [
  { label: 'Revenue', value: 1240, color: chartColors[0] },
  { label: 'Cost', value: 760, color: chartColors[1] },
];

export const progressLegendItems: ReadonlyArray<ChartLegendItem> = [
  { label: 'Direct', value: 420, maxValue: 600, color: chartColors[0] },
  { label: 'Referral', value: 260, maxValue: 600, color: chartColors[1] },
  { label: 'Organic', value: 580, maxValue: 600, color: chartColors[2] },
];

const wave = (i: number) => Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14);

/** The chart above the hover legend: two lines over 24 days. */
export const legendHoverChart: MiniChartSpec = {
  id: 'charts-legend-hover',
  title: 'Revenue and cost by day',
  width: 640,
  height: 213,
  margin: { top: 5, right: 12, bottom: 5, left: 5 },
  data: globalThis.Array.from({ length: 24 }, (_, i) => ({
    date: Format.shortDate(new Date(2025, 0, 1 + i)),
    revenue: wave(i),
    cost: Math.round(520 + Math.cos(i * 0.5) * 140 + i * 8),
  })),
  x: { dataKey: 'date', tickLine: false, axisLine: false, tickMargin: 8, size: 30, every: 6 },
  y: { tickLine: false, axisLine: false, size: 40 },
  grid: { horizontal: true },
  series: [
    {
      key: 'revenue',
      label: 'Revenue',
      color: chartColors[0],
      kind: 'line',
      curve: 'natural',
      width: 2.5,
    },
    {
      key: 'cost',
      label: 'Cost',
      color: chartColors[1],
      kind: 'line',
      curve: 'natural',
      width: 2.5,
    },
  ],
};

const Props = Schema.Struct({ name: Schema.Literals(chartChromeNames) });

const Model = Schema.Struct({
  /** The cell the tooltip shows, kept while it fades out. */
  index: Schema.Int,
  visible: Schema.Boolean,
  /** The cursor, in points from the card's corner. */
  x: Schema.Number,
  y: Schema.Number,
  /** The card's corner on the screen, and its size. */
  left: Schema.Number,
  top: Schema.Number,
  width: Schema.Number,
  height: Schema.Number,
  /** The row of the chart legend in focus, or -1. */
  hovered: Schema.Int,
  /** The row of the second legend in focus, or -1: it keeps its own state. */
  local: Schema.Int,
});
export type ChartChromeModel = typeof Model.Type;

export const chartChromeMessages = {
  Boxed: {
    left: Schema.Number,
    top: Schema.Number,
    width: Schema.Number,
    height: Schema.Number,
  },
  Moved: { x: Schema.Number, y: Schema.Number },
  Entered: { index: Schema.Int },
  Focused: { index: Schema.Int },
  Toggled: { index: Schema.Int },
  Left: {},
  Hovered: { index: Schema.Int },
  Localized: { index: Schema.Int },
} as const;
export const ChartChromeMessage = UiSchema.TaggedEnum(chartChromeMessages);

export const chartChromeSpec = {
  name: 'DesignSystemChartChromeCard',
  props: Props,
  model: Model,
  message: ChartChromeMessage,
};

type Context = { model: ChartChromeModel };
type Index = { index: number };
const cellCount = cursorCells.length;

/** A cell's center in points, once the card's width and height are known. */
function cellCenter(model: ChartChromeModel, index: number) {
  return { x: (model.width / cellCount) * (index + 0.5), y: model.height / 2 };
}

const focus = ({ model }: Context, { index }: Index): ChartChromeModel => ({
  ...model,
  ...cellCenter(model, index),
  index,
  visible: true,
});

export const chartChromeBehavior = {
  init: (): ChartChromeModel => ({
    index: 0,
    visible: false,
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    hovered: -1,
    local: -1,
  }),
  update: {
    /** The card's size and corner. */
    Boxed: (
      { model }: Context,
      { left, top, width, height }: { left: number; top: number; width: number; height: number },
    ): ChartChromeModel =>
      left === model.left && top === model.top && width === model.width && height === model.height
        ? model
        : { ...model, left, top, width, height },
    /** A pointer move. A native view sends its own offsets, and its corner is 0. */
    Moved: ({ model }: Context, { x, y }: { x: number; y: number }): ChartChromeModel => ({
      ...model,
      x: x - model.left,
      y: y - model.top,
    }),
    Entered: ({ model }: Context, { index }: Index): ChartChromeModel => ({
      ...model,
      index,
      visible: true,
    }),
    Focused: focus,
    /** A touch on a cell shows it at the cell's center, and a second touch hides it. */
    Toggled: ({ model }: Context, { index }: Index): ChartChromeModel =>
      model.visible && model.index === index
        ? { ...model, visible: false }
        : focus({ model }, { index }),
    Left: ({ model }: Context): ChartChromeModel =>
      model.visible ? { ...model, visible: false } : model,
    Hovered: ({ model }: Context, { index }: Index): ChartChromeModel =>
      index === model.hovered ? model : { ...model, hovered: index },
    Localized: ({ model }: Context, { index }: Index): ChartChromeModel =>
      index === model.local ? model : { ...model, local: index },
  },
};
