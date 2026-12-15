import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockChoroplethExplorerData from '@repo/design-system/ui/block-choropleth-explorer-data';
import { choroplethExplorerLabels } from '@repo/design-system/ui/block-choropleth-explorer-options';
import type { BlockChoroplethExplorerOptions } from '@repo/design-system/ui/block-choropleth-explorer-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockChoroplethExplorerMessage = UiSchema.TaggedEnum({
  PickedMetric: { value: Schema.String },
  Hovered: { index: Schema.Number },
  Opened: { index: Schema.Number },
  Back: {},
  ToggledStep: { step: Schema.Number },
  ListKey: { key: Schema.String },
  ListFocused: {},
  Retried: {},
});

const BlockChoroplethExplorerEvents = UiSchema.TaggedEnum({
  MetricChanged: { metric: Schema.String },
  RegionOpened: { region: Schema.String },
  RetryAsked: {},
});

const Place = {
  id: Schema.String,
  name: Schema.String,
  values: Schema.Record(Schema.String, Schema.Number),
};

const Message = BlockChoroplethExplorerMessage;

export const blockChoroplethExplorerSpec = {
  name: 'DesignSystemBlockChoroplethExplorer',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    regions: Schema.Array(
      Schema.Struct({
        ...Place,
        col: Schema.Number,
        row: Schema.Number,
        places: Schema.Array(Schema.Struct(Place)),
      }),
    ),
    metrics: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        label: Schema.String,
        kind: Schema.Literals(['count', 'percent', 'decimal']),
        unit: Schema.optional(Schema.String),
        listTitle: Schema.String,
        summary: Schema.String,
      }),
    ),
    defaultMetric: Schema.String,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    metric: Schema.String,
    hovered: Schema.Number,
    active: Schema.Number,
    selected: Schema.Number,
    step: Schema.Number,
    returned: Schema.Number,
  }),
  message: Message,
  events: BlockChoroplethExplorerEvents,
} as const;

type Props = typeof blockChoroplethExplorerSpec.props.Type;
type Metric = Props['metrics'][number];
const EMPTY_METRIC: Metric = { id: '', label: '', kind: 'count', listTitle: '', summary: '' };
const metricIn = (props: Props, id: string) =>
  props.metrics.find((m) => m.id === id) ?? props.metrics[0] ?? EMPTY_METRIC;
/** Region indexes from the highest value of the metric to the lowest. */
const rankedIn = (props: Props, id: string) =>
  BlockChoroplethExplorerData.rankedBy(
    props.regions.map((r) => r.values[metricIn(props, id).id] ?? 0),
  );

type Update = Component.Update<
  typeof blockChoroplethExplorerSpec.model.Type,
  typeof Message.Type,
  typeof BlockChoroplethExplorerEvents.Type,
  Props
>;

const definition = Component.define(blockChoroplethExplorerSpec);

export const blockChoroplethExplorerState = {
  init: definition.init(($) => ({
    metric: $.props.defaultMetric,
    hovered: -1,
    active: -1,
    selected: -1,
    step: -1,
    returned: 0,
  })),
  update: ($: Update, message: typeof Message.Type) =>
    Message.match(message, {
      PickedMetric: ({ value }) =>
        $.evolve({ metric: value }).emit(
          BlockChoroplethExplorerEvents.MetricChanged({ metric: value }),
        ),
      Hovered: ({ index }) => $.evolve({ hovered: index }),
      Opened: ({ index }) =>
        $.evolve({ selected: index, active: index, hovered: -1 }).emit(
          BlockChoroplethExplorerEvents.RegionOpened({ region: $.props.regions[index]?.id ?? '' }),
        ),
      Back: () => $.evolve({ selected: -1, returned: $.model.returned + 1 }),
      ToggledStep: ({ step }) => $.evolve({ step: $.model.step === step ? -1 : step }),
      ListFocused: () =>
        $.model.active >= 0
          ? $.model
          : $.evolve({ active: rankedIn($.props, $.model.metric)[0] ?? 0 }),
      Retried: () => $.emit(BlockChoroplethExplorerEvents.RetryAsked()),
      ListKey: ({ key }) => {
        const order = rankedIn($.props, $.model.metric);
        const at = order.indexOf($.model.active);
        if (key === 'Enter' || key === ' ') {
          return $.model.active < 0
            ? $.model
            : $.evolve({ selected: $.model.active }).emit(
                BlockChoroplethExplorerEvents.RegionOpened({
                  region: $.props.regions[$.model.active]?.id ?? '',
                }),
              );
        }
        let next = at;
        if (key === 'ArrowDown' || key === 'ArrowRight') {
          next = at + 1;
        } else if (key === 'ArrowUp' || key === 'ArrowLeft') {
          next = at - 1;
        } else if (key === 'Home') {
          next = 0;
        } else if (key === 'End') {
          next = order.length - 1;
        }
        return $.evolve({
          active: order[BlockChoroplethExplorerData.clamp(next, 0, order.length - 1)] ?? 0,
          hovered: -1,
        });
      },
    }),
};

/** What `BlockChoroplethExplorer(h, options)` hands the component as props. */
export const blockChoroplethExplorerProps = <M>(
  options: BlockChoroplethExplorerOptions<M>,
): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  regions: options.regions,
  metrics: options.metrics,
  defaultMetric: options.defaultMetric ?? options.metrics[0]?.id ?? '',
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockChoroplethExplorerEmit = <M>(options: BlockChoroplethExplorerOptions<M>) => ({
  MetricChanged: ({ metric }: { readonly metric: string }) => options.onMetricChange?.(metric),
  RegionOpened: ({ region }: { readonly region: string }) => options.onRegionOpen?.(region),
  RetryAsked: () => options.onRetry?.(),
});

export type BlockChoroplethExplorerModel = typeof blockChoroplethExplorerSpec.model.Type;

export function blockChoroplethExplorerView(props: Props, model: BlockChoroplethExplorerModel) {
  const labels = BlockAnalytics.withLabels(choroplethExplorerLabels, props.labels);
  const int = BlockAnalytics.count(props.locale);
  const dec = BlockAnalytics.count(props.locale, 1);
  const pct = BlockAnalytics.percent(props.locale, 1);
  const metric = metricIn(props, model.metric);
  /** A value of a metric in its own words: `1,926`, `8.1%`, `4.1 days`. */
  const formatOf = (m: Metric) => (n: number) => {
    if (m.kind === 'count') {
      return int(n);
    }
    if (m.kind === 'percent') {
      return pct(n);
    }
    return m.unit === undefined ? dec(n) : BlockAnalytics.fill(m.unit, { n: dec(n) });
  };
  const format = formatOf(metric);
  const pick = (r: { readonly values: Readonly<globalThis.Record<string, number>> }) =>
    r.values[metric.id] ?? 0;
  const { regions } = props;
  const values = regions.map(pick);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const stepOf = (v: number) =>
    BlockChoroplethExplorerData.clamp(
      Math.floor(((v - lo) / (hi - lo || 1)) * BlockChoroplethExplorerData.STEPS),
      0,
      BlockChoroplethExplorerData.STEPS - 1,
    );
  const order = rankedIn(props, metric.id);
  const highest = regions[order[0] ?? 0];
  const lowest = regions[order.at(-1) ?? 0];
  const selected = model.selected >= 0 ? (regions[model.selected] ?? null) : null;
  let focus = model.active;
  if (model.hovered >= 0) {
    focus = model.hovered;
  } else if (model.selected >= 0) {
    focus = model.selected;
  }
  const dimmed = (i: number) =>
    (model.step >= 0 ? stepOf(values[i] ?? 0) !== model.step : false) ||
    (selected !== null && i !== model.selected);
  const rankOf = (i: number) => order.indexOf(i) + 1;
  const ranked = (i: number) =>
    BlockAnalytics.fill(labels.ranked, {
      rank: String(rankOf(i)),
      count: String(regions.length),
      metric: metric.label.toLowerCase(),
    });
  return {
    labels,
    metric,
    format,
    pick,
    formatOf,
    values,
    lo,
    hi,
    stepOf,
    order,
    lead:
      highest === undefined || lowest === undefined
        ? ''
        : BlockAnalytics.fill(labels.highestLowest, { highest: highest.name, lowest: lowest.name }),
    selected,
    focus,
    dimmed,
    rankOf,
    ranked,
    opened: (r: Props['regions'][number], i: number) =>
      BlockAnalytics.fill(labels.opened, {
        name: r.name,
        value: format(pick(r)),
        rank: String(rankOf(i)),
        count: String(regions.length),
        metric: metric.label.toLowerCase(),
      }),
    shapes: BlockChoroplethExplorerData.hexShapes(regions),
    metricOptions: props.metrics.map((m) => ({ value: m.id, label: m.label })),
    stepLabel: (from: number, to: number, n: number) =>
      BlockAnalytics.fill(n === 1 ? labels.stepOne : labels.step, {
        from: format(from),
        to: format(to),
        count: String(n),
      }),
    isEmpty: regions.length === 0,
  };
}
