import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockConnectedScatterData from '@repo/design-system/ui/block-connected-scatter-data';
import { connectedScatterLabels } from '@repo/design-system/ui/block-connected-scatter-options';
import type { BlockConnectedScatterOptions } from '@repo/design-system/ui/block-connected-scatter-options';
import { Effect, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

export const BlockConnectedScatterModel = Schema.Struct({
  channel: Schema.String,
  index: Schema.Number,
  playing: Schema.Boolean,
  run: Schema.Number,
});

export type BlockConnectedScatterModelType = typeof BlockConnectedScatterModel.Type;

export const BlockConnectedScatterMessage = UiSchema.TaggedEnum({
  PickedChannel: { value: Schema.String },
  Scrubbed: { index: Schema.Number },
  TogglePlay: {},
  Ticked: { run: Schema.Number },
  Retried: {},
});

const BlockConnectedScatterEvents = UiSchema.TaggedEnum({
  ChannelChanged: { channel: Schema.String },
  RetryAsked: {},
});

export type BlockConnectedScatterMessageType = typeof BlockConnectedScatterMessage.Type;

const ScatterTick = Command.make(
  'BlockConnectedScatterTick',
  { args: { run: Schema.Number } },
  ({ run }) => Effect.sleep(700).pipe(Effect.as(BlockConnectedScatterMessage.Ticked({ run }))),
);

export const blockConnectedScatterSpec = {
  name: 'BlockConnectedScatter',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    channels: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        label: Schema.String,
        name: Schema.String,
        points: Schema.Array(
          Schema.Struct({
            period: Schema.String,
            spend: Schema.Number,
            won: Schema.Number,
            gross: Schema.Number,
            months: Schema.Number,
          }),
        ),
      }),
    ),
    target: Schema.Struct({ cost: Schema.Number, months: Schema.Number }),
    currency: Schema.String,
    defaultChannel: Schema.String,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: BlockConnectedScatterModel,
  message: BlockConnectedScatterMessage,
  events: BlockConnectedScatterEvents,
} as const;

type Props = typeof blockConnectedScatterSpec.props.Type;
/** The index of the last period. */
const lastOf = (props: Props) => Math.max(0, (props.channels[0]?.points.length ?? 1) - 1);
/**
 * The month shown: -1 in the model means the person has not moved it, so the
 * latest month, read from the channels each time, even ones that arrive later.
 */
const indexOf = (props: Props, index: number) =>
  index < 0 ? lastOf(props) : Math.min(lastOf(props), index);

const definition = Component.define(blockConnectedScatterSpec);

type Update = Component.Update<
  BlockConnectedScatterModelType,
  BlockConnectedScatterMessageType,
  typeof BlockConnectedScatterEvents.Type,
  Props
>;

const blockConnectedScatterStateRaw = {
  init: definition.init(($) => ({
    channel: $.props.defaultChannel,
    index: -1,
    playing: false,
    run: 0,
  })),
  update: ($: Update, message: BlockConnectedScatterMessageType) =>
    BlockConnectedScatterMessage.match(message, {
      PickedChannel: ({ value }) =>
        $.evolve({ channel: value }).emit(
          BlockConnectedScatterEvents.ChannelChanged({ channel: value }),
        ),
      Retried: () => $.emit(BlockConnectedScatterEvents.RetryAsked()),
      Scrubbed: ({ index }) =>
        $.evolve({
          index: Math.min(lastOf($.props), Math.max(0, index)),
          playing: false,
          run: $.model.run + 1,
        }),
      TogglePlay: () => {
        if ($.model.playing) {
          return $.evolve({ playing: false, run: $.model.run + 1 });
        }
        const run = $.model.run + 1;
        const at = indexOf($.props, $.model.index);
        const startIndex = at >= lastOf($.props) ? 0 : at;
        return $.evolve({ playing: true, run, index: startIndex }).run(ScatterTick.make({ run }));
      },
      Ticked: ({ run }) => {
        if (run !== $.model.run || !$.model.playing) {
          return $.model;
        }
        const next = indexOf($.props, $.model.index) + 1;
        if (next >= lastOf($.props)) {
          return $.evolve({ index: lastOf($.props), playing: false });
        }
        return $.evolve({ index: next }).run(ScatterTick.make({ run }));
      },
    }),
};

/** What `BlockConnectedScatter(h, options)` hands the component as props. */
export const blockConnectedScatterProps = <M>(options: BlockConnectedScatterOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  channels: options.channels,
  target: options.target,
  currency: options.currency,
  defaultChannel: options.defaultChannel ?? options.channels[0]?.id ?? '',
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockConnectedScatterEmit = <M>(options: BlockConnectedScatterOptions<M>) => ({
  ChannelChanged: ({ channel }: { readonly channel: string }) => options.onChannelChange?.(channel),
  RetryAsked: () => options.onRetry?.(),
});

/** `2026-10` as a local date. */
const monthOf = (iso: string) => {
  const [y = 1970, m = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, 1);
};

export function blockConnectedScatterView(props: Props, model: BlockConnectedScatterModelType) {
  const labels = BlockAnalytics.withLabels(connectedScatterLabels, props.labels);
  const money = new Intl.NumberFormat(props.locale, {
    style: 'currency',
    currency: props.currency,
    maximumFractionDigits: 0,
  });
  const fmtMoney = (n: number) => money.format(Math.round(n));
  const fmtInt = BlockAnalytics.count(props.locale);
  const fmtDec = BlockAnalytics.count(props.locale, 1);
  const monthFmt = new Intl.DateTimeFormat(props.locale, { month: 'short', year: 'numeric' });
  const periodLabel = (iso: string) => monthFmt.format(monthOf(iso));
  const channel = props.channels.find((c) => c.id === model.channel) ?? props.channels[0];
  const rows = channel?.points ?? [];
  const last = lastOf(props);
  const index = indexOf(props, model.index);
  const row = rows[index] ?? rows[0] ?? { period: '', spend: 0, won: 0, gross: 0, months: 0 };
  const all = props.channels.flatMap((c) => c.points);
  const xAxis = BlockConnectedScatterData.niceAxis([
    ...all.map(BlockConnectedScatterData.scatterCost),
    props.target.cost,
  ]);
  const yAxis = BlockConnectedScatterData.niceAxis([
    ...all.map((p) => p.months),
    props.target.months,
  ]);
  const px = (cost: number) => BlockConnectedScatterData.along(xAxis, cost);
  const py = (months: number) => 100 - BlockConnectedScatterData.along(yAxis, months);
  const ok = BlockConnectedScatterData.scatterInTarget(row, props.target);
  const points = rows.map((r) => ({
    x: px(BlockConnectedScatterData.scatterCost(r)),
    y: py(r.months),
  }));
  const monthLabel = periodLabel(row.period);
  const name = channel?.name ?? '';
  const description = `${BlockAnalytics.fill(labels.summary, {
    period: monthLabel,
    channel: name,
    cost: fmtMoney(BlockConnectedScatterData.scatterCost(row)),
    months: fmtDec(row.months),
    gross: fmtMoney(row.gross),
  })} ${ok ? labels.inTarget : labels.outOfTarget}.`;
  return {
    labels,
    id: channel?.id ?? '',
    name,
    rows,
    last,
    index,
    row,
    ok,
    points,
    monthLabel,
    description,
    chartLabel: `${BlockAnalytics.fill(labels.chart, {
      cost: labels.cost,
      months: labels.months,
      channel: name,
      costLo: fmtMoney(xAxis.lo),
      monthsLo: fmtDec(yAxis.lo),
    })} ${description}`,
    caption: BlockAnalytics.fill(labels.caption, { channel: name }),
    channelOptions: props.channels.map((c) => ({ value: c.id, label: c.label })),
    isEmpty: rows.length === 0,
    xAxis,
    yTicks: yAxis.ticks.toReversed(),
    px,
    py,
    zone: { width: px(props.target.cost), height: 100 - py(props.target.months) },
    fmtMoney,
    fmtInt,
    fmtDec,
    periodLabel,
    inTarget: (r: (typeof rows)[number]) =>
      BlockConnectedScatterData.scatterInTarget(r, props.target),
  };
}

export const blockConnectedScatterState = blockConnectedScatterStateRaw;
