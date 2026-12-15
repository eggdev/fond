import * as Format from '@repo/design-system/ui/advanced-cartesian/format';
import * as Scales from '@repo/design-system/ui/advanced-cartesian/scales';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export type AdvancedBarOrientation = 'vertical' | 'horizontal';
export type AdvancedBarStatus = 'ready' | 'loading';

export type AdvancedBarGradientStop = {
  readonly offset: number;
  readonly color: string;
};

export type AdvancedBarSeries = {
  readonly key: string;
  readonly label?: string;
  readonly color: string;
  readonly gradientStops?: ReadonlyArray<AdvancedBarGradientStop>;
};

export type AdvancedBarMargin = {
  readonly top?: number;
  readonly right?: number;
  readonly bottom?: number;
  readonly left?: number;
};

export type AdvancedBarReferenceArea = {
  readonly y1: number;
  readonly y2: number;
  readonly label?: string;
  readonly color?: string;
};

export type AdvancedBarDeadline = {
  readonly date: Date;
  readonly label?: string;
  readonly color?: string;
};

export type AdvancedBarTrendLine = {
  readonly dataKey: string;
  readonly color?: string;
  readonly gradientEnd?: string;
};

export type AdvancedBarAnnotations = {
  readonly referenceAreas?: ReadonlyArray<AdvancedBarReferenceArea>;
  readonly weekends?: boolean | { readonly fillType?: 'stripes' | 'solid' };
  readonly deadlines?: ReadonlyArray<AdvancedBarDeadline>;
  readonly trendLines?: ReadonlyArray<AdvancedBarTrendLine>;
};

export type AdvancedBarDepthOptions = {
  readonly enabled: boolean;
  readonly minBarHeight?: number;
  readonly groundShadow?: number;
};

export type AdvancedBarPulseOptions = {
  readonly activeIndex: number;
  readonly paused?: boolean;
};

export type AdvancedBarSquaresOptions = {
  readonly squareGap: number;
  readonly groupGap?: number;
  readonly fit?: boolean;
  readonly showTrack?: boolean;
};

export type AdvancedBarLegendItem = {
  readonly label: string;
  readonly value: number;
  readonly color: string;
};

export type AdvancedBarChartOptions = {
  readonly key?: string;
  readonly title: string;
  readonly data: ReadonlyArray<Readonly<globalThis.Record<string, unknown>>>;
  readonly xKey?: string;
  readonly series: ReadonlyArray<AdvancedBarSeries>;
  readonly orientation?: AdvancedBarOrientation;
  readonly stacked?: boolean;
  readonly stackGap?: number;
  readonly barGap?: number;
  readonly aspectRatio?: '2 / 1' | '3 / 1';
  readonly margin?: AdvancedBarMargin;
  readonly showGridHorizontal?: boolean;
  readonly showGridVertical?: boolean;
  readonly status?: AdvancedBarStatus;
  readonly loadingFill?: string;
  readonly revealSignature?: string;
  readonly legendHoveredIndex?: number | null;
  readonly annotations?: AdvancedBarAnnotations;
  readonly depth?: AdvancedBarDepthOptions;
  readonly pulse?: AdvancedBarPulseOptions;
  readonly squares?: AdvancedBarSquaresOptions;
};

export type AdvancedBarLegendOptions<M> = {
  readonly items: ReadonlyArray<AdvancedBarLegendItem>;
  readonly hoveredIndex?: number | null;
  readonly onHoverChange?: (index: number | null) => M;
};

export const AdvancedBarDatumSchema = Schema.Struct({
  label: Schema.String,
  tooltipTitle: Schema.String,
  time: Schema.NullOr(Schema.Number),
  isWeekend: Schema.Boolean,
});

export const AdvancedBarSeriesSchema = Schema.Struct({
  key: Schema.String,
  label: Schema.String,
  color: Schema.String,
  gradientStops: Schema.Array(Schema.Struct({ offset: Schema.Number, color: Schema.String })),
  values: Schema.Array(Schema.Number),
});

export const AdvancedBarPropsSchema = Schema.Struct({
  title: Schema.String,
  orientation: Schema.Literals(['vertical', 'horizontal']),
  stacked: Schema.Boolean,
  stackGap: Schema.Number,
  barGap: Schema.Number,
  aspectRatio: Schema.Literals(['2 / 1', '3 / 1']),
  margin: Schema.Struct({
    top: Schema.Number,
    right: Schema.Number,
    bottom: Schema.Number,
    left: Schema.Number,
  }),
  showGridHorizontal: Schema.Boolean,
  showGridVertical: Schema.Boolean,
  status: Schema.Literals(['ready', 'loading']),
  loadingFill: Schema.NullOr(Schema.String),
  revealSignature: Schema.String,
  legendHoveredIndex: Schema.NullOr(Schema.Number),
  rows: Schema.Array(AdvancedBarDatumSchema),
  series: Schema.Array(AdvancedBarSeriesSchema),
  referenceAreas: Schema.Array(
    Schema.Struct({
      y1: Schema.Number,
      y2: Schema.Number,
      label: Schema.NullOr(Schema.String),
      color: Schema.String,
    }),
  ),
  weekends: Schema.NullOr(Schema.Literals(['stripes', 'solid'])),
  deadlines: Schema.Array(
    Schema.Struct({
      time: Schema.Number,
      label: Schema.NullOr(Schema.String),
      color: Schema.String,
    }),
  ),
  trendLines: Schema.Array(
    Schema.Struct({
      dataKey: Schema.String,
      color: Schema.String,
      gradientEnd: Schema.NullOr(Schema.String),
    }),
  ),
  depth: Schema.NullOr(
    Schema.Struct({
      minBarHeight: Schema.Number,
      groundShadow: Schema.Number,
    }),
  ),
  pulse: Schema.NullOr(
    Schema.Struct({
      activeIndex: Schema.Int,
      paused: Schema.Boolean,
    }),
  ),
  squares: Schema.NullOr(
    Schema.Struct({
      squareGap: Schema.Number,
      groupGap: Schema.Number,
      fit: Schema.Boolean,
      showTrack: Schema.Boolean,
    }),
  ),
});
export type AdvancedBarProps = typeof AdvancedBarPropsSchema.Type;

export const AdvancedBarModelSchema = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number,
  hovered: Schema.Int,
  box: Schema.Number,
});
export type AdvancedBarModel = typeof AdvancedBarModelSchema.Type;

export const advancedBarMessages = {
  Resized: { width: Schema.Number, height: Schema.Number },
  Hovered: { index: Schema.Int },
  BoxSized: { width: Schema.Number },
} as const;
export const AdvancedBarMessage = UiSchema.TaggedEnum(advancedBarMessages);

export const advancedBarSpec = {
  name: 'DesignSystemAdvancedBarChart',
  props: AdvancedBarPropsSchema,
  model: AdvancedBarModelSchema,
  message: AdvancedBarMessage,
};

export const advancedBarBehavior = {
  init: (): AdvancedBarModel => ({ width: 0, height: 0, hovered: -1, box: 0 }),
  update: {
    Resized: (
      { model }: { model: AdvancedBarModel },
      { width, height }: { width: number; height: number },
    ) =>
      width > 0 && height > 0 && (width !== model.width || height !== model.height)
        ? { ...model, width, height }
        : model,
    Hovered: ({ model }: { model: AdvancedBarModel }, { index }: { index: number }) =>
      index === model.hovered ? model : { ...model, hovered: index },
    BoxSized: ({ model }: { model: AdvancedBarModel }, { width }: { width: number }) =>
      width > 0 && width !== model.box ? { ...model, box: width } : model,
  },
};

const defaultMargin = { top: 28, right: 24, bottom: 36, left: 44 } as const;
const defaultColors = ['#5e6ad2', '#4851ad', '#7380e4'] as const;

function parseRow(row: Readonly<globalThis.Record<string, unknown>>, xKey: string) {
  const raw = row[xKey];
  const d = Scales.dateValue(raw);
  if (d) {
    const day = d.getDay();
    return {
      label: Format.shortDate(d),
      tooltipTitle: Format.weekdayDate(d),
      time: d.getTime(),
      isWeekend: day === 0 || day === 6,
    };
  }
  const text = typeof raw === 'string' || typeof raw === 'number' ? String(raw) : '';
  return { label: text, tooltipTitle: text, time: null, isWeekend: false };
}

function parseWeekends(weekends: NonNullable<AdvancedBarChartOptions['annotations']>['weekends']) {
  if (!weekends) {
    return null;
  }
  return typeof weekends === 'object' ? (weekends.fillType ?? 'stripes') : 'stripes';
}

function parseExtras(options: AdvancedBarChartOptions) {
  const ann = options.annotations;
  return {
    referenceAreas: (ann?.referenceAreas ?? []).map((a) => ({
      y1: a.y1,
      y2: a.y2,
      label: a.label ?? null,
      color: a.color ?? '#7380e4',
    })),
    weekends: parseWeekends(ann?.weekends),
    deadlines: (ann?.deadlines ?? []).map((dl) => ({
      time: dl.date.getTime(),
      label: dl.label ?? null,
      color: dl.color ?? '#f59e0b',
    })),
    trendLines: (ann?.trendLines ?? []).map((tl) => ({
      dataKey: tl.dataKey,
      color: tl.color ?? '#5e6ad2',
      gradientEnd: tl.gradientEnd ?? null,
    })),
    depth: options.depth?.enabled
      ? {
          minBarHeight: options.depth.minBarHeight ?? 6,
          groundShadow: options.depth.groundShadow ?? 0.26,
        }
      : null,
    pulse: options.pulse
      ? { activeIndex: options.pulse.activeIndex, paused: options.pulse.paused ?? false }
      : null,
    squares: options.squares
      ? {
          squareGap: options.squares.squareGap,
          groupGap: options.squares.groupGap ?? 4,
          fit: options.squares.fit ?? false,
          showTrack: options.squares.showTrack ?? true,
        }
      : null,
  };
}

function parseMargin(margin: AdvancedBarMargin | undefined, orientation: AdvancedBarOrientation) {
  return {
    top: margin?.top ?? defaultMargin.top,
    right: margin?.right ?? defaultMargin.right,
    bottom: margin?.bottom ?? defaultMargin.bottom,
    left: margin?.left ?? (orientation === 'horizontal' ? 80 : defaultMargin.left),
  };
}

export function advancedBarProps(options: AdvancedBarChartOptions): AdvancedBarProps {
  const xKey = options.xKey ?? 'name';
  const orientation = options.orientation ?? 'vertical';
  return {
    title: options.title,
    orientation,
    stacked: options.stacked ?? false,
    stackGap: options.stackGap ?? 0,
    barGap: options.barGap ?? 0.24,
    aspectRatio: options.aspectRatio ?? '2 / 1',
    margin: parseMargin(options.margin, orientation),
    showGridHorizontal: options.showGridHorizontal ?? orientation === 'vertical',
    showGridVertical: options.showGridVertical ?? orientation === 'horizontal',
    status: options.status ?? 'ready',
    loadingFill: options.loadingFill ?? null,
    revealSignature: options.revealSignature ?? '',
    legendHoveredIndex: options.legendHoveredIndex ?? null,
    rows: options.data.map((row) => parseRow(row, xKey)),
    series: options.series.map((s, i) => ({
      key: s.key,
      label: s.label ?? s.key,
      color: s.color || defaultColors[i % defaultColors.length] || '#5e6ad2',
      gradientStops: s.gradientStops ? [...s.gradientStops] : [],
      values: options.data.map((row) => {
        const v = row[s.key];
        return typeof v === 'number' && Number.isFinite(v) ? v : 0;
      }),
    })),
    ...parseExtras(options),
  };
}
