import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockMetricExplorerData from '@repo/design-system/ui/block-metric-explorer-data';
import { metricExplorerLabels } from '@repo/design-system/ui/block-metric-explorer-options';
import type { BlockMetricExplorerOptions } from '@repo/design-system/ui/block-metric-explorer-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockMetricExplorerMessage = UiSchema.TaggedEnum({
  PickedRange: { range: Schema.String },
  PickedMetric: { metric: Schema.String },
  Hovered: { index: Schema.Number },
  Activated: { index: Schema.Number },
  Unpinned: {},
  MeasuredChart: { width: Schema.Number },
  Retried: {},
});

const BlockMetricExplorerEvents = UiSchema.TaggedEnum({
  RangeChanged: { range: Schema.String },
  MetricChanged: { metric: Schema.String },
  RetryAsked: {},
});

const Message = BlockMetricExplorerMessage;

export const blockMetricExplorerSpec = {
  name: 'BlockMetricExplorer',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    metrics: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        label: Schema.String,
        title: Schema.String,
        values: Schema.Array(Schema.Number),
        kind: Schema.Literals(['count', 'share']),
        good: Schema.Literals(['up', 'down']),
      }),
    ),
    start: Schema.String,
    ranges: Schema.Array(Schema.Struct({ value: Schema.String, label: Schema.String })),
    defaultRange: Schema.String,
    defaultMetric: Schema.String,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    range: Schema.String,
    metric: Schema.String,
    pinned: Schema.Number,
    hovered: Schema.Number,
    chartWidth: Schema.Number,
  }),
  message: Message,
  events: BlockMetricExplorerEvents,
} as const;

type Props = typeof blockMetricExplorerSpec.props.Type;
export type BlockMetricExplorerModel = typeof blockMetricExplorerSpec.model.Type;
type Update = Component.Update<
  BlockMetricExplorerModel,
  typeof Message.Type,
  typeof BlockMetricExplorerEvents.Type,
  Props
>;

/** The number of weeks the metrics hold. */
const weeksOf = (props: Props) => Math.max(0, ...props.metrics.map((m) => m.values.length));
/** The weeks a range shows, at most all of them. */
const countIn = (props: Props, range: string) =>
  Math.max(1, Math.min(weeksOf(props), Number(range) || weeksOf(props)));

const definition = Component.define(blockMetricExplorerSpec);

export const blockMetricExplorerState = {
  init: definition.init(($) => ({
    range: $.props.defaultRange,
    metric: $.props.defaultMetric,
    pinned: -1,
    hovered: -1,
    chartWidth: 320,
  })),
  update: ($: Update, message: typeof Message.Type) =>
    Message.match(message, {
      PickedRange: ({ range }) =>
        $.evolve({ range, hovered: -1 }).emit(BlockMetricExplorerEvents.RangeChanged({ range })),
      PickedMetric: ({ metric }) =>
        $.evolve({ metric, hovered: -1 }).emit(BlockMetricExplorerEvents.MetricChanged({ metric })),
      Hovered: ({ index }) => {
        const offset = weeksOf($.props) - countIn($.props, $.model.range);
        return $.evolve({ hovered: index < 0 ? -1 : index + offset });
      },
      Activated: ({ index }) => {
        const abs = index + weeksOf($.props) - countIn($.props, $.model.range);
        return $.evolve({ pinned: $.model.pinned === abs ? -1 : abs });
      },
      Unpinned: () => $.evolve({ pinned: -1 }),
      MeasuredChart: ({ width }) =>
        width > 0 && Math.abs(width - $.model.chartWidth) >= 2
          ? $.evolve({ chartWidth: width })
          : $.model,
      Retried: () => $.emit(BlockMetricExplorerEvents.RetryAsked()),
    }),
};

/** What `BlockMetricExplorer(h, options)` hands the component as props. */
export const blockMetricExplorerProps = <M>(options: BlockMetricExplorerOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  metrics: options.metrics,
  start: options.start,
  ranges: options.ranges,
  defaultRange: options.defaultRange ?? options.ranges[0]?.value ?? '',
  defaultMetric: options.defaultMetric ?? options.metrics[0]?.id ?? '',
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockMetricExplorerEmit = <M>(options: BlockMetricExplorerOptions<M>) => ({
  RangeChanged: ({ range }: { readonly range: string }) => options.onRangeChange?.(range),
  MetricChanged: ({ metric }: { readonly metric: string }) => options.onMetricChange?.(metric),
  RetryAsked: () => options.onRetry?.(),
});

/** `2025-11-02` as a local date. */
const dayOf = (iso: string) => {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const MINUS = '\u2212';
const sign = (n: number) => (n < 0 ? MINUS : '+');
const EMPTY_METRIC = {
  id: '',
  label: '',
  title: '',
  values: [],
  kind: 'count',
  good: 'up',
} as const;

export function blockMetricExplorerView(props: Props, model: BlockMetricExplorerModel) {
  const labels = BlockAnalytics.withLabels(metricExplorerLabels, props.labels);
  const int = BlockAnalytics.count(props.locale);
  const pct1 = BlockAnalytics.percent(props.locale, 1);
  const dec1 = BlockAnalytics.count(props.locale, 1);
  const monthDay = new Intl.DateTimeFormat(props.locale, { month: 'short', day: 'numeric' });
  const first = dayOf(props.start);
  const weekStart = (abs: number) =>
    new Date(first.getFullYear(), first.getMonth(), first.getDate() + 7 * abs);
  const fmtMonthDay = (d: Date) => monthDay.format(d);
  const count = countIn(props, model.range);
  const offset = weeksOf(props) - count;
  const metric =
    props.metrics.find((m) => m.id === model.metric) ?? props.metrics[0] ?? EMPTY_METRIC;
  const format = (n: number) =>
    metric.kind === 'share' ? pct1(n) : `${n < 0 ? MINUS : ''}${int(Math.abs(n))}`;
  const diffText = (n: number) =>
    metric.kind === 'share'
      ? `${sign(n)}${BlockAnalytics.fill(labels.points, { n: dec1(Math.abs(n)) })}`
      : `${sign(n)}${int(Math.abs(n))}`;
  const signedPct = (n: number) => `${sign(n)}${pct1(Math.abs(n))}`;
  const window = metric.values.slice(offset);
  const dates = window.map((_, i) => weekStart(offset + i));
  const lo = Math.min(...window);
  const hi = Math.max(...window);
  const fit = BlockMetricExplorerData.fitDomain(lo, hi);
  const ticks = BlockMetricExplorerData.evenTicks(lo, hi, 4);
  const last = count - 1;
  const mid = Math.floor(last / 2);

  const pin = model.pinned >= offset ? model.pinned - offset : null;
  const pinValue = pin === null ? null : (window[pin] ?? null);
  const shown = model.hovered >= offset ? model.hovered - offset : last;
  const shownValue = window[shown] ?? 0;
  const diff = pinValue === null ? null : shownValue - pinValue;
  let good = true;
  if (diff !== null) {
    good = metric.good === 'up' ? diff >= 0 : diff <= 0;
  }
  const pct = pinValue === null ? 0 : BlockMetricExplorerData.pctChange(shownValue, pinValue);
  /** The difference's role: none for the pinned week itself. */
  let tone: 'good' | 'bad' | 'even' = good ? 'good' : 'bad';
  if (pin === shown) {
    tone = 'even';
  }

  return {
    labels,
    format,
    diffText,
    signedPct,
    fmtMonthDay,
    weekOf: (d: Date | undefined) =>
      d === undefined ? '' : BlockAnalytics.fill(labels.weekOf, { date: fmtMonthDay(d) }),
    rangeOptions: props.ranges,
    metricOptions: props.metrics.map((m) => ({ value: m.id, label: m.label })),
    isEmpty: window.length === 0,
    count,
    offset,
    metric,
    window,
    dates,
    fit,
    ticks,
    last,
    mid,
    pin,
    pinValue,
    shown,
    shownValue,
    diff,
    good,
    pct,
    hasHover: model.hovered >= offset,
    tone,
  };
}
