import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** One day cell in a heatmap column. */
export type HeatmapBin = {
  readonly count: number;
  readonly bin: number;
  readonly date: Date;
};

/** One week column in a heatmap. */
export type HeatmapColumn = {
  readonly bin: number;
  readonly bins: ReadonlyArray<HeatmapBin>;
};

/** Optional visual separator between column groups. */
export type HeatmapSeparatorSpec =
  | {
      readonly kind: 'every';
      readonly every: number;
      readonly spacing?: number;
      readonly strokeStyle?: 'solid' | 'dashed';
    }
  | {
      readonly kind: 'quarter';
      readonly spacing?: number;
      readonly showLabels?: boolean;
      readonly strokeStyle?: 'solid' | 'dashed';
    };

/**
 * Shared public options for `HeatmapChart` on web and native.
 * @public
 */
export type HeatmapChartOptions = {
  readonly title: string;
  readonly data: ReadonlyArray<HeatmapColumn>;
  readonly status?: 'ready' | 'loading';
  readonly loadingLabel?: string;
  readonly showLegend?: boolean;
  readonly separator?: HeatmapSeparatorSpec;
  readonly activeScale?: number;
  readonly inactiveScale?: number;
  readonly inactiveOpacity?: number;
  readonly palette?: ReadonlyArray<string>;
};

/** The activity ramp (levels 0..4): an empty cell in `hover`, then the one-measure scale from low to high. */
export const HEATMAP_PALETTE = [
  'var(--hover)',
  'var(--data-scale-2)',
  'var(--data-scale-3)',
  'var(--data-scale-4)',
  'var(--data-scale-5)',
] as const;

export const HEATMAP_SKELETON_PALETTE = [
  'var(--hover)',
  'var(--press)',
  'var(--surface-raised)',
] as const;

const START = new Date(2025, 0, 5);

function rawCount(v: number): number {
  if (v < 7) {
    return 0;
  }
  if (v < 11) {
    return 1;
  }
  if (v < 14) {
    return 2;
  }
  if (v < 17) {
    return 3;
  }
  return v - 13;
}

function countFor(week: number, day: number, seed: number): number {
  const v = (week * 31 + day * 17 + seed * 13) % 23;
  const base = rawCount(v);
  return day === 0 || day === 6 ? Math.floor(base / 2) : base;
}

/** Deterministic 52-week contribution dataset matching the Effect gallery source. */
export function heatmapColumns(weeks: number, seed: number): ReadonlyArray<HeatmapColumn> {
  return globalThis.Array.from({ length: weeks }, (_col, week) => ({
    bin: week,
    bins: globalThis.Array.from({ length: 7 }, (_row, day) => ({
      count: countFor(week, day, seed),
      bin: day,
      date: new Date(START.getFullYear(), START.getMonth(), START.getDate() + week * 7 + day),
    })),
  }));
}

export const heatmapDemoDatasets = [heatmapColumns(52, 0), heatmapColumns(52, 1)] as const;

export const HeatmapPropsSchema = Schema.Struct({
  title: Schema.String,
  data: Schema.Array(
    Schema.Struct({
      bin: Schema.Number,
      bins: Schema.Array(
        Schema.Struct({
          count: Schema.Number,
          bin: Schema.Number,
          time: Schema.Number,
        }),
      ),
    }),
  ),
  status: Schema.Literals(['ready', 'loading']),
  loadingLabel: Schema.String,
  showLegend: Schema.Boolean,
  separatorKind: Schema.Literals(['none', 'every', 'quarter']),
  separatorEvery: Schema.Number,
  separatorSpacing: Schema.Number,
  separatorShowLabels: Schema.Boolean,
  separatorStrokeStyle: Schema.Literals(['solid', 'dashed']),
  activeScale: Schema.Number,
  inactiveScale: Schema.Number,
  inactiveOpacity: Schema.Number,
  palette: Schema.Array(Schema.String),
});

export type HeatmapProps = typeof HeatmapPropsSchema.Type;

export function heatmapProps(options: HeatmapChartOptions): HeatmapProps {
  const sep = options.separator;
  return {
    title: options.title,
    data: options.data.map((col) => ({
      bin: col.bin,
      bins: col.bins.map((b) => ({ count: b.count, bin: b.bin, time: b.date.getTime() })),
    })),
    status: options.status ?? 'ready',
    loadingLabel: options.loadingLabel ?? 'Loading',
    showLegend: options.showLegend ?? false,
    separatorKind: sep ? sep.kind : 'none',
    separatorEvery: sep?.kind === 'every' ? sep.every : 4,
    separatorSpacing: sep?.spacing ?? (sep?.kind === 'quarter' ? 10 : 6),
    separatorShowLabels: sep?.kind === 'quarter' ? (sep.showLabels ?? false) : false,
    separatorStrokeStyle: sep?.strokeStyle ?? 'solid',
    activeScale: options.activeScale ?? 1.15,
    inactiveScale: options.inactiveScale ?? 1,
    inactiveOpacity: options.inactiveOpacity ?? 0.45,
    palette: options.palette ? [...options.palette] : [...HEATMAP_PALETTE],
  };
}

export const heatmapMessages = {
  Resized: { width: Schema.Number, height: Schema.Number },
  HoveredCell: { index: Schema.Number },
  HoveredLevel: { level: Schema.NullOr(Schema.Number) },
} as const;

export const HeatmapMessage = UiSchema.TaggedEnum(heatmapMessages);

export const heatmapSpec = {
  name: 'DesignSystemHeatmapChart',
  props: HeatmapPropsSchema,
  model: Schema.Struct({
    width: Schema.Number,
    height: Schema.Number,
    hoveredCell: Schema.Number,
    hoveredLevel: Schema.NullOr(Schema.Number),
  }),
  message: HeatmapMessage,
} as const;

const initialHoveredLevel: number | null = null;

export const heatmapBehavior = {
  init: () => ({ width: 720, height: 156, hoveredCell: -1, hoveredLevel: initialHoveredLevel }),
  update: {
    Resized: (
      $: {
        readonly model: {
          readonly width: number;
          readonly height: number;
          readonly hoveredCell: number;
          readonly hoveredLevel: number | null;
        };
        readonly evolve: (patch: {
          readonly width?: number;
          readonly height?: number;
          readonly hoveredCell?: number;
          readonly hoveredLevel?: number | null;
        }) => unknown;
      },
      { width, height }: { readonly width: number; readonly height: number },
    ) => (width > 0 ? $.evolve({ width, height }) : $.model),
    HoveredCell: (
      $: { readonly evolve: (patch: { readonly hoveredCell?: number }) => unknown },
      { index }: { readonly index: number },
    ) => $.evolve({ hoveredCell: index }),
    HoveredLevel: (
      $: { readonly evolve: (patch: { readonly hoveredLevel?: number | null }) => unknown },
      { level }: { readonly level: number | null },
    ) => $.evolve({ hoveredLevel: level }),
  },
} as const;
