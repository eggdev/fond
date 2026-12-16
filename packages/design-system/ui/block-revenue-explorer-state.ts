import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockRevenueExplorerData from '@repo/design-system/ui/block-revenue-explorer-data';
import type { FlowRow, SeriesId } from '@repo/design-system/ui/block-revenue-explorer-data';
import { revenueExplorerLabels } from '@repo/design-system/ui/block-revenue-explorer-options';
import type { BlockRevenueExplorerOptions } from '@repo/design-system/ui/block-revenue-explorer-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

/** The windows the range picker offers, in months, kept to the months given. */
const RANGES = [3, 6, 12, 24] as const;

export const BlockRevenueExplorerMessage = UiSchema.TaggedEnum({
  PickedRange: { months: Schema.Number },
  ToggledSeries: { id: Schema.String },
  ToggledEarlier: { on: Schema.Boolean },
  SetWindow: { start: Schema.Number, end: Schema.Number },
  Nudged: { part: Schema.String, delta: Schema.Number },
  Hovered: { index: Schema.Number },
  Ignored: {},
  Retried: {},
});

const BlockRevenueExplorerEvents = UiSchema.TaggedEnum({
  WindowChanged: { from: Schema.String, to: Schema.String },
  RetryAsked: {},
});

/** A window moved by a handle or the whole body, kept inside `count` months and `MIN_LEN` long. */
export const nudgeWindow = (s: number, e: number, part: string, delta: number, count: number) => {
  const len = e - s;
  if (part === 'start') {
    return {
      start: BlockRevenueExplorerData.clamp(
        s + delta,
        0,
        e - (BlockRevenueExplorerData.MIN_LEN - 1),
      ),
      end: e,
    };
  }
  if (part === 'end') {
    return {
      start: s,
      end: BlockRevenueExplorerData.clamp(
        e + delta,
        s + (BlockRevenueExplorerData.MIN_LEN - 1),
        count - 1,
      ),
    };
  }
  const start = BlockRevenueExplorerData.clamp(s + delta, 0, count - 1 - len);
  return { start, end: start + len };
};

export const blockRevenueExplorerSpec = {
  name: 'DesignSystemBlockRevenueExplorer',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    startingMrr: Schema.Number,
    months: Schema.Array(
      Schema.Struct({
        period: Schema.String,
        added: Schema.Number,
        upgrades: Schema.Number,
        lost: Schema.Number,
      }),
    ),
    currency: Schema.String,
    defaultMonths: Schema.Number,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    start: Schema.Number,
    end: Schema.Number,
    hidden: Schema.Array(Schema.String),
    earlier: Schema.Boolean,
    hoverIndex: Schema.Number,
  }),
  message: BlockRevenueExplorerMessage,
  events: BlockRevenueExplorerEvents,
} as const;

type Props = typeof blockRevenueExplorerSpec.props.Type;
type Model = typeof blockRevenueExplorerSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof BlockRevenueExplorerMessage.Type,
  typeof BlockRevenueExplorerEvents.Type,
  Props
>;

const definition = Component.define(blockRevenueExplorerSpec);
const Message = BlockRevenueExplorerMessage;

/** The window as the caller names it, then the model moved to it. */
const moveTo = ($: Update, start: number, end: number) =>
  $.evolve({ start, end, hoverIndex: -1 }).emit(
    BlockRevenueExplorerEvents.WindowChanged({
      from: $.props.months[start]?.period ?? '',
      to: $.props.months[end]?.period ?? '',
    }),
  );

export const blockRevenueExplorerState = {
  init: definition.init(($) => {
    const count = $.props.months.length;
    return {
      start: Math.max(0, count - $.props.defaultMonths),
      end: Math.max(0, count - 1),
      hidden: [],
      earlier: false,
      hoverIndex: -1,
    };
  }),
  update: ($: Update, message: typeof Message.Type) =>
    Message.match(message, {
      PickedRange: ({ months }) => {
        const count = $.props.months.length;
        return moveTo($, Math.max(0, count - months), count - 1);
      },
      ToggledSeries: ({ id }) =>
        $.evolve({
          hidden: $.model.hidden.includes(id)
            ? $.model.hidden.filter((x) => x !== id)
            : [...$.model.hidden, id],
        }),
      ToggledEarlier: ({ on }) => $.evolve({ earlier: on }),
      SetWindow: ({ start, end }) => {
        const count = $.props.months.length;
        return moveTo(
          $,
          BlockRevenueExplorerData.clamp(start, 0, count - BlockRevenueExplorerData.MIN_LEN),
          BlockRevenueExplorerData.clamp(end, BlockRevenueExplorerData.MIN_LEN - 1, count - 1),
        );
      },
      Nudged: ({ part, delta }) => {
        const next = nudgeWindow($.model.start, $.model.end, part, delta, $.props.months.length);
        return moveTo($, next.start, next.end);
      },
      Hovered: ({ index }) => $.evolve({ hoverIndex: index }),
      Ignored: () => $.model,
      Retried: () => $.emit(BlockRevenueExplorerEvents.RetryAsked()),
    }),
};

/** What `BlockRevenueExplorer(h, options)` hands the component as props. */
export const blockRevenueExplorerProps = <M>(options: BlockRevenueExplorerOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  startingMrr: options.startingMrr,
  months: options.months,
  currency: options.currency,
  defaultMonths: options.defaultMonths ?? 12,
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockRevenueExplorerEmit = <M>(options: BlockRevenueExplorerOptions<M>) => ({
  WindowChanged: (window: { readonly from: string; readonly to: string }) =>
    options.onWindowChange?.(window),
  RetryAsked: () => options.onRetry?.(),
});

const MINUS = '−';

/** `2026-10` as a local date. */
const monthOf = (iso: string) => {
  const [y = 1970, m = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, 1);
};

export function blockRevenueExplorerView(props: Props, model: Model) {
  const labels = BlockAnalytics.withLabels(revenueExplorerLabels, props.labels);
  const r = BlockRevenueExplorerData.revenueOf(props.startingMrr, props.months);
  const { count } = r;
  const money = new Intl.NumberFormat(props.locale, {
    style: 'currency',
    currency: props.currency,
    maximumFractionDigits: 0,
  });
  const short = new Intl.NumberFormat(props.locale, {
    style: 'currency',
    currency: props.currency,
    notation: 'compact',
    maximumFractionDigits: 0,
  });
  const monthYear = new Intl.DateTimeFormat(props.locale, { month: 'short', year: 'numeric' });
  const fmtMoney = (n: number) => money.format(Math.round(Math.abs(n)));
  const fmtSignedMoney = (n: number) => `${n < 0 ? MINUS : '+'}${fmtMoney(n)}`;
  const fmtPct = (n: number) => BlockAnalytics.percent(props.locale, 1)(Math.abs(n));
  const tickLabel = (n: number) => `${n < 0 ? MINUS : ''}${short.format(Math.abs(n))}`;
  const dateAt = (i: number) => monthOf(props.months[i]?.period ?? '1970-01');
  const monthLabel = (i: number) => monthYear.format(dateAt(i));
  const start = BlockRevenueExplorerData.clamp(model.start, 0, Math.max(0, count - 1));
  const end = BlockRevenueExplorerData.clamp(model.end, start, Math.max(0, count - 1));
  const stats = r.windowStats(start, end);
  const shown = (id: SeriesId) => !model.hidden.includes(id);
  const ranges = RANGES.filter((m) => m <= count);
  const activeRange =
    end === count - 1 && ranges.some((m) => m === stats.len) ? String(stats.len) : 'custom';

  const idx = globalThis.Array.from({ length: stats.len }, (_, i) => start + i);
  const posMax = Math.max(
    ...idx.map(
      (i) =>
        (shown('new') ? (r.added[i] ?? 0) : 0) + (shown('upgrades') ? (r.upgrades[i] ?? 0) : 0),
    ),
    0,
  );
  const lostMax = shown('lost') ? Math.max(0, ...idx.map((i) => r.lost[i] ?? 0)) : 0;
  /** About two gridlines above zero for the tallest month, whatever the flows' size. */
  const step = BlockRevenueExplorerData.niceStep(Math.max(posMax, lostMax, 1) / 2);
  const top = Math.max(step, Math.ceil(posMax / step) * step);
  const bottom = shown('lost') ? -Math.max(step, Math.ceil(lostMax / step) * step) : 0;

  const rows: FlowRow[] = idx.map((i, k) => {
    const before = i - stats.len;
    return {
      date: dateAt(i),
      index: k,
      added: r.added[i] ?? 0,
      upgrades: r.upgrades[i] ?? 0,
      lost: r.lost[i] ?? 0,
      net: r.netOf(i),
      prevNet: before >= 0 ? r.netOf(before) : null,
      prevDate: before >= 0 ? dateAt(before) : null,
    };
  });

  const ticks: number[] = [];
  for (let t = bottom; t <= top; t += step) {
    ticks.push(t);
  }
  const from = monthLabel(start);
  const to = monthLabel(end);

  const ready = props.status === 'ready' && count >= BlockRevenueExplorerData.MIN_LEN;
  return {
    labels,
    count,
    start,
    end,
    stats,
    shown,
    activeRange,
    rangeOptions: [
      ...ranges.map((m) => ({
        value: String(m),
        label: BlockAnalytics.fill(labels.rangeMonths, { n: String(m) }),
      })),
      ...(activeRange === 'custom' ? [{ value: 'custom', label: labels.custom }] : []),
    ],
    /** Empty until the chart can draw, so loading, failed and short cards name no window. */
    windowText: ready ? BlockAnalytics.fill(labels.window, { from, to, n: String(stats.len) }) : '',
    since: BlockAnalytics.fill(labels.since, { month: from }),
    trend: BlockAnalytics.fill(stats.end >= stats.start ? labels.grew : labels.fell, {
      from: fmtMoney(stats.start),
      to: fmtMoney(stats.end),
    }),
    summary: BlockAnalytics.fill(labels.summary, {
      n: String(stats.len),
      added: fmtMoney(stats.sumAdded),
      upgrades: fmtMoney(stats.sumUpgrades),
      lost: fmtMoney(stats.sumLost),
    }),
    chartLabel: BlockAnalytics.fill(labels.chart, { from, to }),
    seriesLabel: { new: labels.new, upgrades: labels.upgrades, lost: labels.lost },
    top,
    bottom,
    rows,
    ticks,
    fmtMoney,
    fmtSignedMoney,
    fmtPct,
    tickLabel,
    monthLabel,
    monthOfDate: (d: Date) => monthYear.format(d),
    strip: r.strip(),
    isEmpty: count < BlockRevenueExplorerData.MIN_LEN,
    /** Loaded, with enough months to draw: the chart, its range picker and its subtitle show. */
    ready,
    /** Fewer billed months than the explorer draws, or none: the empty state says which. */
    empty:
      count > 0 && count < BlockRevenueExplorerData.MIN_LEN
        ? {
            title: labels.shortTitle,
            description: BlockAnalytics.fill(labels.shortHelp, {
              n: String(BlockRevenueExplorerData.MIN_LEN),
            }),
          }
        : props.empty,
  };
}
