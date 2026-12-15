import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockMetricsDashboardData from '@repo/design-system/ui/block-metrics-dashboard-data';
import type { MetricWindow } from '@repo/design-system/ui/block-metrics-dashboard-data';
import { metricsDashboardLabels } from '@repo/design-system/ui/block-metrics-dashboard-options';
import type {
  BlockMetricsDashboardLabels,
  BlockMetricsDashboardOptions,
} from '@repo/design-system/ui/block-metrics-dashboard-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockMetricsDashboardMessage = UiSchema.TaggedEnum({
  PickedRange: { range: Schema.String },
  PickedMetric: { id: Schema.String },
  ToggledCompare: { on: Schema.Boolean },
  ChartHovered: { index: Schema.Number },
  ChartFocused: {},
  ChartBlurred: {},
  ChartKey: { key: Schema.String },
  MeasuredChart: { width: Schema.Number, height: Schema.Number },
  Retried: {},
});

const BlockMetricsDashboardEvents = UiSchema.TaggedEnum({
  RangeChanged: { range: Schema.String },
  MetricChanged: { id: Schema.String },
  RetryAsked: {},
});

const metricSchema = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  unit: Schema.String,
  agg: Schema.Literals(['sum', 'mean']),
  good: Schema.Literals(['up', 'down']),
  dates: Schema.Array(Schema.String),
  current: Schema.Array(Schema.Number),
  before: Schema.Array(Schema.Number),
});

const splitSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  countLabel: Schema.String,
  items: Schema.Array(Schema.Struct({ name: Schema.String, value: Schema.Number })),
});

export const blockMetricsDashboardSpec = {
  name: 'DesignSystemBlockMetricsDashboard',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    metrics: Schema.Array(metricSchema),
    splits: Schema.Array(splitSchema),
    ranges: Schema.Array(Schema.Struct({ value: Schema.String, label: Schema.String })),
    range: Schema.optional(Schema.String),
    defaultRange: Schema.String,
    defaultMetric: Schema.String,
    defaultCompare: Schema.Boolean,
    downloadName: Schema.String,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    range: Schema.String,
    metric: Schema.String,
    compare: Schema.Boolean,
    chartHover: Schema.Number,
    chartFocus: Schema.Number,
    chartWidth: Schema.Number,
    chartHeight: Schema.Number,
  }),
  message: BlockMetricsDashboardMessage,
  events: BlockMetricsDashboardEvents,
} as const;

const definition = Component.define(blockMetricsDashboardSpec);
const Message = BlockMetricsDashboardMessage;

type Props = typeof blockMetricsDashboardSpec.props.Type;
const metricOf = (props: Props, id: string) =>
  props.metrics.find((m) => m.id === id) ?? props.metrics[0];
const daysOf = (props: Props, id: string) => metricOf(props, id)?.current.length ?? 1;

const stepIndex = (at: number, last: number, key: string): number => {
  if (key === 'ArrowRight') {
    return BlockMetricsDashboardData.clamp(at + 1, 0, last);
  }
  if (key === 'ArrowLeft') {
    return BlockMetricsDashboardData.clamp(at - 1, 0, last);
  }
  if (key === 'Home') {
    return 0;
  }
  if (key === 'End') {
    return last;
  }
  return at;
};

type Model = typeof blockMetricsDashboardSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  typeof BlockMetricsDashboardEvents.Type,
  Props
>;

export const blockMetricsDashboardState = {
  init: definition.init(($) => ({
    range: $.props.defaultRange,
    metric: $.props.defaultMetric,
    compare: $.props.defaultCompare,
    chartHover: -1,
    chartFocus: -1,
    chartWidth: 320,
    chartHeight: 220,
  })),
  update: ($: Update, message: typeof Message.Type) =>
    Message.match(message, {
      PickedRange: ({ range }) =>
        $.evolve({ range, chartHover: -1, chartFocus: -1 }).emit(
          BlockMetricsDashboardEvents.RangeChanged({ range }),
        ),
      PickedMetric: ({ id }) =>
        $.evolve({ metric: id, chartHover: -1, chartFocus: -1 }).emit(
          BlockMetricsDashboardEvents.MetricChanged({ id }),
        ),
      ToggledCompare: ({ on }) => $.evolve({ compare: on }),
      ChartHovered: ({ index }) => $.evolve({ chartHover: index }),
      ChartFocused: () =>
        $.model.chartFocus >= 0
          ? $.model
          : $.evolve({ chartFocus: daysOf($.props, $.model.metric) - 1 }),
      ChartBlurred: () => $.evolve({ chartFocus: -1 }),
      ChartKey: ({ key }) => {
        const last = daysOf($.props, $.model.metric) - 1;
        const at = $.model.chartFocus < 0 ? last : $.model.chartFocus;
        return $.evolve({ chartFocus: stepIndex(at, last, key), chartHover: -1 });
      },
      MeasuredChart: ({ width, height }) =>
        width === $.model.chartWidth && height === $.model.chartHeight
          ? $.model
          : $.evolve({ chartWidth: Math.max(1, width), chartHeight: Math.max(1, height) }),
      Retried: () => $.emit(BlockMetricsDashboardEvents.RetryAsked()),
    }),
};

/** What `BlockMetricsDashboard(h, options)` hands the component as props. */
export const blockMetricsDashboardProps = <M>(options: BlockMetricsDashboardOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  metrics: options.metrics,
  splits: options.splits ?? [],
  ranges: options.ranges,
  ...(options.range === undefined ? {} : { range: options.range }),
  defaultRange: options.defaultRange ?? options.ranges[0]?.value ?? '',
  defaultMetric: options.defaultMetric ?? options.metrics[0]?.id ?? '',
  defaultCompare: options.defaultCompare ?? true,
  downloadName: options.downloadName ?? '',
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockMetricsDashboardEmit = <M>(options: BlockMetricsDashboardOptions<M>) => ({
  RangeChanged: ({ range }: { range: string }) => options.onRangeChange?.(range),
  MetricChanged: ({ id }: { id: string }) => options.onMetricChange?.(id),
  RetryAsked: () => options.onRetry?.(),
});

/**
 * A tile's change in words: New with no period before, No change or from 0
 * when that period summed to zero, else its share. Neutral ones take no
 * arrow and no trend color.
 */
export const deltaOf = (
  win: MetricWindow,
  words: BlockMetricsDashboardLabels,
  pct: (n: number) => string,
): { readonly neutral: boolean; readonly up: boolean; readonly text: string } => {
  if (!win.comparable) {
    return { neutral: true, up: true, text: words.noBefore };
  }
  if (win.fromZero) {
    return win.total === 0
      ? { neutral: true, up: true, text: words.noChange }
      : { neutral: false, up: win.total > 0, text: words.fromZero };
  }
  return { neutral: false, up: win.pct >= 0, text: pct(Math.abs(win.pct)) };
};

/** Derived view model for `BlockMetricsDashboard`, shared by web and native. Null when there is no figure, or the picked one has no days. */
export function blockMetricsDashboardView(props: Props, model: Model) {
  const metric = metricOf(props, model.metric);
  if (metric === undefined || BlockMetricsDashboardData.windowOf(metric).current.length === 0) {
    return null;
  }
  const labels = BlockAnalytics.withLabels(metricsDashboardLabels, props.labels);
  const int = BlockAnalytics.count(props.locale);
  const one = new Intl.NumberFormat(props.locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const pct = BlockAnalytics.percent(props.locale);
  const monthDay = new Intl.DateTimeFormat(props.locale, { month: 'short', day: 'numeric' });
  const longDay = new Intl.DateTimeFormat(props.locale, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  const totalOf = (m: { readonly agg: 'sum' | 'mean' }, v: number) =>
    m.agg === 'sum' ? int(v) : one.format(v);
  const w = BlockMetricsDashboardData.windowOf(metric);
  let peak = 0;
  for (let i = 1; i < w.current.length; i++) {
    if ((w.current[i] ?? -Infinity) > (w.current[peak] ?? -Infinity)) {
      peak = i;
    }
  }
  const peakDate = w.dates[peak];

  const allVals = model.compare ? [...w.current, ...w.before] : [...w.current];
  const lowest = Math.min(...allVals);
  const highest = Math.max(...allVals);
  const pad = Math.max(1, (highest - lowest) * 0.14);
  const domainLow = Math.max(0, Math.floor(lowest - pad));
  const domainHigh = Math.ceil(highest + pad);
  const ticks = [0, 1, 2, 3].map((k) => domainLow + ((domainHigh - domainLow) * (3 - k)) / 3);

  const money = (v: number) => totalOf(metric, v);
  const valueLabel = (v: number) => `${money(v)}${metric.unit === '' ? '' : ` ${metric.unit}`}`;

  const chartAt = BlockMetricsDashboardData.clamp(
    model.chartHover >= 0 ? model.chartHover : model.chartFocus,
    -1,
    w.current.length - 1,
  );
  const activeDate = chartAt >= 0 ? w.dates[chartAt] : undefined;
  const activeCurrent = chartAt >= 0 ? w.current[chartAt] : undefined;
  const activeBefore = chartAt >= 0 && model.compare ? w.before[chartAt] : undefined;
  const activeText =
    activeDate !== undefined && activeCurrent !== undefined
      ? `${longDay.format(activeDate)}: ${valueLabel(activeCurrent)}${activeBefore === undefined ? '' : ` (${labels.vs} ${valueLabel(activeBefore)})`}`
      : '';
  const days = String(w.days);

  return {
    labels,
    int,
    pct,
    monthDay: (d: Date) => monthDay.format(d),
    totalOf,
    range: props.range ?? model.range,
    metric,
    w,
    tiles: props.metrics.map((m) => ({ m, win: BlockMetricsDashboardData.windowOf(m) })),
    peakText:
      peakDate === undefined
        ? ''
        : BlockAnalytics.fill(labels.peakedOn, {
            label: metric.label,
            date: longDay.format(peakDate),
          }),
    byDay: BlockAnalytics.fill(labels.byDay, { label: metric.label }),
    compareText: BlockAnalytics.fill(labels.compare, { days }),
    chartLabel: BlockAnalytics.fill(labels.chartHelp, { label: metric.label, days }),
    domainLow,
    domainHigh,
    ticks,
    money,
    valueLabel,
    chartAt,
    activeCurrent,
    activeText,
  };
}
export type DashboardView = NonNullable<ReturnType<typeof blockMetricsDashboardView>>;
