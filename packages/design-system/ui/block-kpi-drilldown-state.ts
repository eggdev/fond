import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import { kpiDrilldownLabels } from '@repo/design-system/ui/block-kpi-drilldown-options';
import type {
  BlockKpiDrilldownOptions,
  KpiMetric,
} from '@repo/design-system/ui/block-kpi-drilldown-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockKpiDrilldownMessage = UiSchema.TaggedEnum({
  PickedRange: { range: Schema.String },
  ToggledBefore: { on: Schema.Boolean },
  Opened: { id: Schema.String },
  Closed: {},
  Retried: {},
});

const Message = BlockKpiDrilldownMessage;

const BlockKpiDrilldownEvents = UiSchema.TaggedEnum({
  RangeChanged: { range: Schema.String },
  MetricOpened: { id: Schema.String },
  RetryAsked: {},
});

const metricSchema = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  good: Schema.Literals(['up', 'down']),
  dates: Schema.Array(Schema.String),
  current: Schema.Array(Schema.Number),
  before: Schema.Array(Schema.Number),
  breakdown: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      now: Schema.Number,
      was: Schema.Number,
    }),
  ),
});

export const blockKpiDrilldownSpec = {
  name: 'DesignSystemBlockKpiDrilldown',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    metrics: Schema.Array(metricSchema),
    ranges: Schema.Array(Schema.Struct({ value: Schema.String, label: Schema.String })),
    range: Schema.optional(Schema.String),
    defaultRange: Schema.String,
    defaultShowBefore: Schema.Boolean,
    breakdownTitle: Schema.String,
    breakdownLabel: Schema.String,
    breakdownTotalLabel: Schema.String,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    range: Schema.String,
    before: Schema.Boolean,
    open: Schema.NullOr(Schema.String),
  }),
  message: Message,
  events: BlockKpiDrilldownEvents,
} as const;

type Props = typeof blockKpiDrilldownSpec.props.Type;
export type BlockKpiDrilldownModel = typeof blockKpiDrilldownSpec.model.Type;
type Update = Component.Update<
  BlockKpiDrilldownModel,
  typeof Message.Type,
  typeof BlockKpiDrilldownEvents.Type,
  Props
>;

const definition = Component.define(blockKpiDrilldownSpec);

export const blockKpiDrilldownState = {
  init: definition.init(($) => ({
    range: $.props.defaultRange,
    before: $.props.defaultShowBefore,
    open: null,
  })),
  update: ($: Update, message: typeof Message.Type) =>
    Message.match(message, {
      PickedRange: ({ range }) =>
        $.evolve({ range }).emit(BlockKpiDrilldownEvents.RangeChanged({ range })),
      ToggledBefore: ({ on }) => $.evolve({ before: on }),
      Opened: ({ id }) => $.evolve({ open: id }).emit(BlockKpiDrilldownEvents.MetricOpened({ id })),
      Closed: () => $.evolve({ open: null }),
      Retried: () => $.emit(BlockKpiDrilldownEvents.RetryAsked()),
    }),
};

/** What `BlockKpiDrilldown(h, options)` hands the component as props. */
export const blockKpiDrilldownProps = <M>(options: BlockKpiDrilldownOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  metrics: options.metrics,
  ranges: options.ranges,
  ...(options.range === undefined ? {} : { range: options.range }),
  defaultRange: options.defaultRange ?? options.ranges[0]?.value ?? '',
  defaultShowBefore: options.defaultShowBefore ?? true,
  breakdownTitle: options.breakdownTitle,
  breakdownLabel: options.breakdownLabel,
  breakdownTotalLabel: options.breakdownTotalLabel,
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockKpiDrilldownEmit = <M>(options: BlockKpiDrilldownOptions<M>) => ({
  RangeChanged: ({ range }: { range: string }) => options.onRangeChange?.(range),
  MetricOpened: ({ id }: { id: string }) => options.onMetricOpen?.(id),
  RetryAsked: () => options.onRetry?.(),
});

const sum = (xs: ReadonlyArray<number>) => {
  let total = 0;
  for (const x of xs) {
    total += x;
  }
  return total;
};

/** The change from `before` to `current`, in percent. */
export const pctChange = (current: number, before: number) =>
  before === 0 ? 0 : ((current - before) / Math.abs(before)) * 100;

/** An SVG path through `values` in a 100 by 100 box, between `lo` and `hi`. */
export function linePath(values: ReadonlyArray<number>, lo: number, hi: number): string {
  const span = Math.max(hi - lo, 1);
  const last = Math.max(1, values.length - 1);
  return values
    .map((v, i) => {
      const x = ((i / last) * 100).toFixed(2);
      const y = (100 - ((v - lo) / span) * 100).toFixed(2);
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');
}

/** `2026-10-06` as a local date. */
const dayOf = (iso: string) => {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** A delta: favorable when it moves the good way; not comparable when nothing came before. */
export type Delta = {
  readonly up: boolean;
  readonly favorable: boolean;
  readonly comparable: boolean;
  readonly text: string;
};

/** The tiles, the open metric's chart and table, and the words they print. */
export function blockKpiDrilldownView(props: Props, model: BlockKpiDrilldownModel) {
  const labels = BlockAnalytics.withLabels(kpiDrilldownLabels, props.labels);
  const int = BlockAnalytics.count(props.locale);
  const pct = BlockAnalytics.percent(props.locale);
  const longDay = new Intl.DateTimeFormat(props.locale, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  const delta = (now: number, was: number, good: KpiMetric['good']): Delta => {
    if (was === 0) {
      return { up: true, favorable: true, comparable: false, text: labels.noBefore };
    }
    const change = pctChange(now, was);
    const up = change >= 0;
    return { up, favorable: up === (good === 'up'), comparable: true, text: pct(Math.abs(change)) };
  };
  const tiles = props.metrics.map((metric) => {
    const total = Math.round(sum(metric.current));
    const totalBefore = Math.round(sum(metric.before));
    const lo = Math.min(...metric.current);
    const hi = Math.max(...metric.current);
    const span = Math.max(hi - lo, 1);
    return {
      metric,
      total,
      totalBefore,
      totalText: int(total),
      delta: delta(total, totalBefore, metric.good),
      sparkPath: linePath(metric.current, lo - span * 0.25, hi + span * 0.25),
    };
  });
  const tile = tiles.find((t) => t.metric.id === model.open);
  const detail =
    tile === undefined
      ? null
      : (() => {
          const { metric } = tile;
          let peak = 0;
          for (let i = 1; i < metric.current.length; i++) {
            if ((metric.current[i] ?? 0) > (metric.current[peak] ?? 0)) {
              peak = i;
            }
          }
          const all = model.before ? [...metric.current, ...metric.before] : metric.current;
          const lo = Math.min(...all);
          const hi = Math.max(...all);
          const currentPath = linePath(metric.current, lo, hi);
          const shares = metric.breakdown.map((r) => (tile.total === 0 ? 0 : r.now / tile.total));
          const maxShare = Math.max(...shares, 0.0001);
          const row = (name: string, now: number, was: number, share: number | null) => ({
            name,
            now: int(now),
            was: int(was),
            delta: delta(now, was, metric.good),
            share: pct((share ?? 1) * 100),
            width: share === null ? null : (share / maxShare) * 100,
          });
          const peakDate = metric.dates[peak];
          return {
            ...tile,
            peakText:
              peakDate === undefined
                ? ''
                : `${metric.label} ${labels.peakedOn} ${longDay.format(dayOf(peakDate))}.`,
            currentPath,
            areaPath: `${currentPath} L 100 100 L 0 100 Z`,
            beforePath: model.before ? linePath(metric.before, lo, hi) : '',
            rows: [
              ...metric.breakdown.map((r, i) => ({
                id: r.id,
                total: false,
                ...row(r.name, r.now, r.was, shares[i] ?? 0),
              })),
              {
                id: 'total',
                total: true,
                ...row(props.breakdownTotalLabel, tile.total, tile.totalBefore, null),
              },
            ],
          };
        })();
  return { range: props.range ?? model.range, labels, tiles, detail, beforeText: int };
}
