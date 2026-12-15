import type {
  BarChartOptions,
  CartesianChartOptions,
  ChartSeries,
} from '@repo/design-system/ui/cartesian-chart-options';
import * as ChartMotion from '@repo/design-system/ui/chart-motion';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const Row = Schema.Struct({
  /** The axis text of the category. */
  tick: Schema.String,
  /** The category as the tooltip heads it. */
  heading: Schema.String,
  /** Each series' value; null where the row has none, which draws no mark. */
  values: Schema.Array(Schema.NullOr(Schema.Number)),
  /** Each value as the chart prints it; empty where the row has none. */
  texts: Schema.Array(Schema.String),
  /** A token for the whole category, from `colorKey`. */
  token: Schema.optional(Schema.String),
});
const Series = Schema.Struct({ label: Schema.String, token: Schema.String });
const Size = { width: Schema.Number, height: Schema.Number };
const Point = { x: Schema.Number, y: Schema.Number };

export const cartesianProps = Schema.Struct({
  kind: Schema.Literals(['bar', 'line', 'area']),
  title: Schema.String,
  rows: Schema.Array(Row),
  series: Schema.Array(Series),
  /** The value scale, from `lo` to `hi`, and its five tick texts. */
  lo: Schema.Number,
  hi: Schema.Number,
  valueTicks: Schema.Array(Schema.String),
  grid: Schema.Boolean,
  categoryAxis: Schema.Boolean,
  valueAxis: Schema.Boolean,
  stacked: Schema.Boolean,
  horizontal: Schema.Boolean,
  valueLabels: Schema.Boolean,
  negativeToken: Schema.optional(Schema.String),
  selectedIndex: Schema.optional(Schema.Int),
  radius: Schema.Number,
  /** Lines and areas: the curve between points, the point marks and the point labels. */
  curve: Schema.Literals(['natural', 'monotone', 'linear', 'step']),
  dots: Schema.Boolean,
  pointLabels: Schema.Literals(['none', 'value', 'category']),
  /** Areas: each category's piles fill the height, as shares of its total. */
  expanded: Schema.Boolean,
  /** Areas: the fill fades toward the baseline. */
  gradient: Schema.Boolean,
  /** A prefix that keeps the chart's gradient ids apart from another chart's. */
  id: Schema.String,
  /** The hovered category when the caller controls it; -1 for none. */
  hovered: Schema.optional(Schema.Int),
  reducedMotion: Schema.Boolean,
});
export type CartesianProps = typeof cartesianProps.Type;

const CartesianModel = Schema.Struct({
  ...Size,
  ...Point,
  /** Measured text widths, by text. */
  widths: Schema.Record(Schema.String, Schema.Number),
  elapsed: Schema.Number,
  hover: Schema.Int,
  /** The drawn tooltip's measured size; 0 until it is measured. */
  tip: Schema.Struct(Size),
});
export type CartesianModel = typeof CartesianModel.Type;

export const cartesianMessages = {
  Resize: { ...Size, widths: Schema.optional(Schema.Record(Schema.String, Schema.Number)) },
  Frame: { elapsed: Schema.Number },
  Pointer: Point,
  Hover: { index: Schema.Int, ...Point },
  TipSize: Size,
};
export const CartesianMessage = UiSchema.TaggedEnum(cartesianMessages);
export const cartesianEvents = UiSchema.TaggedEnum({ HoverChanged: { index: Schema.Int } });

export const cartesianSpec = {
  name: 'DesignSystemCartesianChart',
  props: cartesianProps,
  message: CartesianMessage,
  model: CartesianModel,
  events: cartesianEvents,
} as const;

/** The draw-in lasts this long; a reduced-motion viewer sees the end at once. */
export const BAR_DRAW_MS = 400;
/** A line takes longer to draw in than a bar takes to rise. */
export const TRACE_DRAW_MS = 900;
export const drawMs = (props: { readonly kind: string }) =>
  props.kind === 'bar' ? BAR_DRAW_MS : TRACE_DRAW_MS;

export const hoverOf = (props: CartesianProps, model: CartesianModel) =>
  props.hovered ?? model.hover;

const definition = Component.define(cartesianSpec);

type CartesianUpdate = Component.Update<
  CartesianModel,
  typeof CartesianMessage.Type,
  typeof cartesianEvents.Type,
  CartesianProps
>;

/** The hover state machine both hosts share. `locate` turns a point into a category index. */
export function cartesianUpdate(
  locate: (props: CartesianProps, model: CartesianModel, x: number, y: number) => number,
) {
  const point = ($: CartesianUpdate, x: number, y: number) => {
    const index = locate($.props, $.model, x, y);
    const next = $.evolve({ hover: index, x, y });
    return index === $.model.hover ? next : next.emit(cartesianEvents.HoverChanged({ index }));
  };
  const update = definition.update({
    Resize: ($, { width, height, widths }) =>
      $.evolve({
        width: Math.round(width),
        height: Math.round(height),
        widths: widths ?? $.model.widths,
      }),
    Frame: ($, { elapsed }) => $.evolve({ elapsed }),
    Pointer: ($, { x, y }) => point($, x, y),
    Hover: ($, { index, x, y }) => {
      const next = $.evolve({ hover: index, x, y });
      return index === $.model.hover ? next : next.emit(cartesianEvents.HoverChanged({ index }));
    },
    TipSize: ($, { width, height }) =>
      $.model.tip.width === width && $.model.tip.height === height
        ? $.model
        : $.evolve({ tip: { width, height } }),
  });
  return ($: CartesianUpdate, message: typeof CartesianMessage.Type) => update($, message);
}

export const cartesianInit = definition.init(({ props }) => ({
  width: 640,
  height: 360,
  x: 0,
  y: 0,
  widths: {},
  elapsed: props.reducedMotion ? drawMs(props) : 0,
  hover: -1,
  tip: { width: 0, height: 0 },
}));

export const cartesianSubscriptions = definition.subscriptions(({ model, props }) => [
  !props.reducedMotion &&
    model.elapsed < drawMs(props) &&
    ChartMotion.chartFrames((elapsed) => CartesianMessage.Frame({ elapsed })),
]);

/**
 * A round top for a value scale: the rough step of four rounds up to a
 * multiple of 5% of its decimal order (305 -> 320, 143 -> 160), as recharts picks it.
 */
export function niceCeiling(highest: number) {
  if (highest <= 0) {
    return 0;
  }
  const rough = highest / 4;
  const order = 10 ** (Math.floor(Math.log10(rough)) + 1);
  const unit = order <= 10 ? order * 0.1 : order * 0.05;
  return Math.ceil(rough / unit) * unit * 4;
}

/** The value scale: from zero to a round top, mirrored below zero when values fall under it. */
export function valueDomain(values: ReadonlyArray<number>, max?: number) {
  const top = Math.max(0, ...values);
  const bottom = Math.min(0, ...values);
  if (bottom < 0 && top > 0) {
    const reach = max ?? niceCeiling(Math.max(top, -bottom));
    return { lo: -reach, hi: reach };
  }
  if (bottom < 0) {
    return { lo: -niceCeiling(-bottom), hi: 0 };
  }
  return { lo: 0, hi: max ?? (niceCeiling(top) || 1) };
}

/** A row's number, or null when the field is missing or not a number: the chart leaves a gap. */
export function numeric(value: string | number | undefined): number | null {
  const n = typeof value === 'number' ? value : Number(value ?? Number.NaN);
  return value === '' || !Number.isFinite(n) ? null : n;
}

export function visibleSeries<M>(options: CartesianChartOptions<M>): ReadonlyArray<ChartSeries> {
  const picked = options.series.find((s) => s.key === options.activeSeries);
  return picked ? [picked] : options.series.slice(0, 9);
}

/** The formatters a chart uses, from the caller's or the locale's. */
export function chartFormat<M>(options: CartesianChartOptions<M>) {
  const numbers = new Intl.NumberFormat(options.locale);
  const value = options.formatValue ?? ((n: number) => numbers.format(n));
  const category = options.formatCategory ?? ((c: string) => c);
  return { value, category, tick: options.formatTick ?? category };
}

/** The trace settings a bar chart leaves at rest. */
export const traceDefaults = (id: string) => ({
  curve: 'natural' as const,
  dots: false,
  pointLabels: 'none' as const,
  expanded: false,
  gradient: false,
  id,
});

/** The caller's options as the component's plain props: rows of numbers and their texts. */
export function barChartProps<M>(
  options: BarChartOptions<M>,
  reducedMotion: boolean,
): CartesianProps {
  const format = chartFormat(options);
  const series = visibleSeries(options);
  const stacked = options.variant === 'stacked';
  const rows = options.data.map((row) => {
    const category = String(row[options.xKey] ?? '');
    const values = series.map((s) => numeric(row[s.key]));
    const token = options.colorKey === undefined ? undefined : row[options.colorKey];
    return {
      tick: format.tick(category),
      heading: format.category(category),
      values,
      texts: values.map((v) => (v === null ? '' : format.value(v))),
      ...(typeof token === 'string' && /^data-[1-9]$/u.test(token) && { token }),
    };
  });
  const sums = rows.flatMap((row) =>
    stacked
      ? [
          row.values.reduce<number>((sum, v) => sum + Math.max(0, v ?? 0), 0),
          row.values.reduce<number>((sum, v) => sum + Math.min(0, v ?? 0), 0),
        ]
      : row.values.flatMap((v) => (v === null ? [] : [v])),
  );
  const { lo, hi } = valueDomain(sums, options.max);
  return {
    kind: 'bar',
    title: options.title,
    rows,
    series: series.map((s) => ({ label: s.label, token: s.token })),
    lo,
    hi,
    valueTicks: [0, 1, 2, 3, 4].map((k) => format.value(lo + ((hi - lo) * k) / 4)),
    grid: options.grid ?? true,
    categoryAxis: options.categoryAxis ?? true,
    valueAxis: options.valueAxis ?? false,
    stacked,
    horizontal: options.orientation === 'horizontal',
    valueLabels: options.valueLabels === true,
    ...(options.negativeToken !== undefined && { negativeToken: options.negativeToken }),
    ...(options.selectedIndex !== undefined && { selectedIndex: options.selectedIndex }),
    radius: options.radius ?? (series.length > 1 ? 4 : 8),
    ...traceDefaults(options.key),
    ...(options.hoveredIndex !== undefined && { hovered: options.hoveredIndex ?? -1 }),
    reducedMotion,
  };
}

/** The sentence a screen reader hears before the data table. */
export function chartSummary(props: CartesianProps, kind: string) {
  const first = props.rows[0]?.heading;
  const last = props.rows.at(-1)?.heading;
  const names = props.series.map((s) => s.label).join(', ');
  const count = props.rows.length === 1 ? '1 category' : `${props.rows.length} categories`;
  let span = '';
  if (first !== undefined) {
    span = last === undefined || last === first ? `, ${first}` : `, ${first} to ${last}`;
  }
  return `${kind}${names === '' ? '' : ` of ${names}`}: ${count}${span}.`;
}

/** The token a category's bar takes: its own, the negative one, or its series'. */
export function barToken(
  props: CartesianProps,
  rowToken: string | undefined,
  value: number,
  seriesToken: string,
) {
  if (rowToken !== undefined) {
    return rowToken;
  }
  return value < 0 && props.negativeToken !== undefined ? props.negativeToken : seriesToken;
}

/** A DataToken as its role name at fill or ink strength. */
export const dataRole = (token: string, strength: 'fill' | 'ink' = 'fill') =>
  `${token}-${strength}`;
