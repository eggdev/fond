import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** One series plotted on a `ScatterChart`. */
export type ScatterSeriesSpec = {
  readonly key: string;
  readonly label: string;
  readonly color: string;
  readonly radius?: number;
  readonly strokeWidth?: number;
  readonly inactiveMode?: 'dim' | 'blur';
};

/** One data row with a date and numeric values keyed by series key. */
export type ScatterDatum = {
  readonly date: Date;
  readonly values: Readonly<globalThis.Record<string, number>>;
};

/** Optional deterministic jitter configuration (for strip / overplotted scatter plots). */
export type ScatterJitterSpec = {
  readonly x: number;
  readonly y: number;
  readonly seed?: number;
};

/** One item in the scatter chart's interactive legend. */
export type ScatterLegendItem = {
  readonly label: string;
  readonly value: number;
  readonly color: string;
};

/**
 * Shared public options for `ScatterChart` on web and native.
 * @public
 */
export type ScatterChartOptions = {
  readonly title: string;
  readonly data: ReadonlyArray<ScatterDatum>;
  readonly series: ReadonlyArray<ScatterSeriesSpec>;
  readonly aspectRatio?: number;
  readonly jitter?: ScatterJitterSpec;
  readonly xLabelFormat?: 'shortDate' | 'month';
  readonly showGrid?: boolean;
  readonly legend?: ReadonlyArray<ScatterLegendItem>;
};

/** Dark Linear scatter palette (hex so web SVG and native Fabric match identically). */
export const SCATTER_PALETTE = {
  primary: '#5e6ad2',
  secondary: '#34d399',
  tertiary: '#fbbf24',
} as const;

function makeScatterDataset(count: number, base: number, amp: number, phase: number) {
  return globalThis.Array.from({ length: count }, (_, i) => ({
    date: new Date(2025, 0, 1 + i),
    values: {
      alpha: Math.round(base + Math.sin(i * 0.9 + phase) * amp + i * 6),
      beta: Math.round(base * 0.6 + Math.cos(i * 0.7 + phase) * amp * 0.8 + i * 3),
    },
  }));
}

export const scatterDemoDatasets = {
  base: makeScatterDataset(24, 500, 140, 0),
  shuffle: makeScatterDataset(24, 500, 180, 2),
  rescale: makeScatterDataset(24, 5000, 1400, 1),
} as const;

export const scatterDemoKeys = ['base', 'shuffle', 'rescale'] as const;
export type ScatterDemoKey = (typeof scatterDemoKeys)[number];

export const scatterDemoSeries: ReadonlyArray<ScatterSeriesSpec> = [
  { key: 'alpha', label: 'Alpha', color: SCATTER_PALETTE.primary, radius: 5, strokeWidth: 0 },
  { key: 'beta', label: 'Beta', color: SCATTER_PALETTE.secondary, radius: 4, strokeWidth: 2 },
];

export const scatterDemoLegend: ReadonlyArray<ScatterLegendItem> = [
  { label: 'Alpha', value: 540, color: SCATTER_PALETTE.primary },
  { label: 'Beta', value: 320, color: SCATTER_PALETTE.secondary },
];

/** Six months, eight samples each sharing an x value (a strip plot with jitter). */
export const scatterJitterData: ReadonlyArray<ScatterDatum> = globalThis.Array.from(
  { length: 48 },
  (_, i) => {
    const month = Math.floor(i / 8);
    const k = i % 8;
    return {
      date: new Date(2025, month, 1),
      values: {
        score: Math.round(60 + Math.sin(i * 1.7) * 25 + month * 5),
        rating: Math.round(40 + Math.cos(i * 1.3) * 20 + k * 2),
      },
    };
  },
);

export const scatterJitterSeries: ReadonlyArray<ScatterSeriesSpec> = [
  {
    key: 'score',
    label: 'Score',
    color: SCATTER_PALETTE.primary,
    radius: 5,
    inactiveMode: 'blur',
  },
  { key: 'rating', label: 'Rating', color: SCATTER_PALETTE.secondary, radius: 4 },
];

export const ScatterPropsSchema = Schema.Struct({
  title: Schema.String,
  aspectRatio: Schema.Number,
  showGrid: Schema.Boolean,
  xLabelFormat: Schema.Literals(['shortDate', 'month']),
  jitterX: Schema.Number,
  jitterY: Schema.Number,
  jitterSeed: Schema.Number,
  data: Schema.Array(
    Schema.Struct({
      time: Schema.Number,
      values: Schema.Record(Schema.String, Schema.Number),
    }),
  ),
  series: Schema.Array(
    Schema.Struct({
      key: Schema.String,
      label: Schema.String,
      color: Schema.String,
      radius: Schema.Number,
      strokeWidth: Schema.Number,
      inactiveMode: Schema.Literals(['dim', 'blur']),
    }),
  ),
  legend: Schema.Array(
    Schema.Struct({
      label: Schema.String,
      value: Schema.Number,
      color: Schema.String,
    }),
  ),
});

export type ScatterProps = typeof ScatterPropsSchema.Type;

export function scatterProps(options: ScatterChartOptions): ScatterProps {
  return {
    title: options.title,
    aspectRatio: options.aspectRatio ?? 3,
    showGrid: options.showGrid ?? true,
    xLabelFormat: options.xLabelFormat ?? 'shortDate',
    jitterX: options.jitter?.x ?? 0,
    jitterY: options.jitter?.y ?? 0,
    jitterSeed: options.jitter?.seed ?? 1,
    data: options.data.map((d) => ({ time: d.date.getTime(), values: { ...d.values } })),
    series: options.series.map((s) => ({
      key: s.key,
      label: s.label,
      color: s.color,
      radius: s.radius ?? 5,
      strokeWidth: s.strokeWidth ?? 0,
      inactiveMode: s.inactiveMode ?? 'dim',
    })),
    legend: (options.legend ?? []).map((item) => ({ ...item })),
  };
}

export const scatterMessages = {
  Resized: { width: Schema.Number, height: Schema.Number },
  HoveredPoint: { index: Schema.Number },
  HoveredSeries: { index: Schema.NullOr(Schema.Number) },
} as const;

export const ScatterMessage = UiSchema.TaggedEnum(scatterMessages);

export const scatterSpec = {
  name: 'DesignSystemScatterChart',
  props: ScatterPropsSchema,
  model: Schema.Struct({
    width: Schema.Number,
    height: Schema.Number,
    hoveredPoint: Schema.Number,
    hoveredSeries: Schema.NullOr(Schema.Number),
  }),
  message: ScatterMessage,
} as const;

const initialHoveredSeries: number | null = null;

export const scatterBehavior = {
  init: () => ({
    width: 660,
    height: 220,
    hoveredPoint: -1,
    hoveredSeries: initialHoveredSeries,
  }),
  update: {
    Resized: (
      $: {
        readonly model: { readonly width: number; readonly height: number };
        readonly evolve: (patch: { readonly width?: number; readonly height?: number }) => unknown;
      },
      { width, height }: { readonly width: number; readonly height: number },
    ) => (width > 0 ? $.evolve({ width, height }) : $.model),
    HoveredPoint: (
      $: { readonly evolve: (patch: { readonly hoveredPoint?: number }) => unknown },
      { index }: { readonly index: number },
    ) => $.evolve({ hoveredPoint: index }),
    HoveredSeries: (
      $: { readonly evolve: (patch: { readonly hoveredSeries?: number | null }) => unknown },
      { index }: { readonly index: number | null },
    ) => $.evolve({ hoveredSeries: index }),
  },
} as const;
