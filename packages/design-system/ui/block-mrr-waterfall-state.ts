import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockMrrWaterfallData from '@repo/design-system/ui/block-mrr-waterfall-data';
import { mrrWaterfallLabels } from '@repo/design-system/ui/block-mrr-waterfall-options';
import type { BlockMrrWaterfallOptions } from '@repo/design-system/ui/block-mrr-waterfall-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockMrrWaterfallMessage = UiSchema.TaggedEnum({
  PickedPeriod: { id: Schema.String },
  PickedUnit: { id: Schema.String },
  Hovered: { row: Schema.String },
  Selected: { kind: Schema.String },
  Retried: {},
});

const BlockMrrWaterfallEvents = UiSchema.TaggedEnum({
  PeriodChanged: { period: Schema.String },
  RetryAsked: {},
});

const accountsSchema = Schema.Array(
  Schema.Struct({ name: Schema.String, plan: Schema.String, amount: Schema.Number }),
);

export const blockMrrWaterfallSpec = {
  name: 'DesignSystemBlockMrrWaterfall',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    periodName: Schema.String,
    start: Schema.Number,
    accounts: Schema.Struct({
      new: accountsSchema,
      upgrades: accountsSchema,
      returned: accountsSchema,
      downgrades: accountsSchema,
      left: accountsSchema,
    }),
    currency: Schema.String,
    periods: Schema.Array(Schema.Struct({ value: Schema.String, label: Schema.String })),
    period: Schema.optional(Schema.String),
    defaultPeriod: Schema.String,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    period: Schema.String,
    unit: Schema.String,
    selected: Schema.String,
    hovered: Schema.String,
  }),
  message: BlockMrrWaterfallMessage,
  events: BlockMrrWaterfallEvents,
} as const;

type Props = typeof blockMrrWaterfallSpec.props.Type;

const definition = Component.define(blockMrrWaterfallSpec);
const Message = BlockMrrWaterfallMessage;

type Model = typeof blockMrrWaterfallSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  typeof BlockMrrWaterfallEvents.Type,
  Props
>;

export const blockMrrWaterfallState = {
  init: definition.init(($) => ({
    period: $.props.defaultPeriod,
    unit: 'money',
    selected: 'new',
    hovered: '',
  })),
  update: ($: Update, message: typeof Message.Type) =>
    Message.match(message, {
      PickedPeriod: ({ id }) =>
        $.evolve({ period: id, hovered: '' }).emit(
          BlockMrrWaterfallEvents.PeriodChanged({ period: id }),
        ),
      PickedUnit: ({ id }) => $.evolve({ unit: id }),
      Hovered: ({ row }) => ($.model.hovered === row ? $.model : $.evolve({ hovered: row })),
      Selected: ({ kind }) => $.evolve({ selected: kind }),
      Retried: () => $.emit(BlockMrrWaterfallEvents.RetryAsked()),
    }),
};

/** What `BlockMrrWaterfall(h, options)` hands the component as props. */
export const blockMrrWaterfallProps = <M>(options: BlockMrrWaterfallOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  periodName: options.periodName,
  start: options.start,
  accounts: options.accounts,
  currency: options.currency,
  periods: options.periods,
  ...(options.period === undefined ? {} : { period: options.period }),
  defaultPeriod: options.defaultPeriod ?? options.periods[0]?.value ?? '',
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockMrrWaterfallEmit = <M>(options: BlockMrrWaterfallOptions<M>) => ({
  PeriodChanged: ({ period }: { period: string }) => options.onPeriodChange?.(period),
  RetryAsked: () => options.onRetry?.(),
});

/** Derived view model for `BlockMrrWaterfall`, shared by web and native. */
export function blockMrrWaterfallView(props: Props, model: Model) {
  const labels = BlockAnalytics.withLabels(mrrWaterfallLabels, props.labels);
  const plural = new Intl.PluralRules(props.locale);
  const many = (n: number, one: string, other: string) =>
    BlockAnalytics.fill(plural.select(n) === 'one' ? one : other, { n: String(n) });
  const whole = new Intl.NumberFormat(props.locale, {
    style: 'currency',
    currency: props.currency,
    maximumFractionDigits: 0,
  });
  const signedMoney = new Intl.NumberFormat(props.locale, {
    style: 'currency',
    currency: props.currency,
    maximumFractionDigits: 0,
    signDisplay: 'exceptZero',
  });
  const pct = BlockAnalytics.percent(props.locale);
  const signedPct = new Intl.NumberFormat(props.locale, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
  });
  const f = {
    money: (n: number) => whole.format(n),
    signedMoney: (n: number) => signedMoney.format(n),
    pct,
    signedPct: (n: number) => signedPct.format(n / 100),
  };
  const kinds = BlockMrrWaterfallData.WATERFALL_KIND_IDS.map((k) => ({
    kind: k,
    label: labels[k],
    title: labels[`${k}Title`],
  }));
  const p = BlockMrrWaterfallData.periodOf(props.start, props.accounts);
  /** Empty only when the read found no revenue and no account moved. */
  const isEmpty =
    p.start === 0 &&
    BlockMrrWaterfallData.WATERFALL_KIND_IDS.every((k) => p.accounts[k].length === 0);
  /** A share of nothing means nothing: with no starting revenue the bars stay in money. */
  const percent = model.unit === 'percent' && p.start > 0;
  const steps = BlockMrrWaterfallData.stepsOf(p, kinds, { start: labels.start, end: labels.end });
  const scale = (v: number) => (percent ? (v / (p.start === 0 ? 1 : p.start)) * 100 : v);
  const show = (v: number) => (percent ? pct(v) : f.money(v));
  const showSigned = (v: number) => (percent ? f.signedPct(scale(v)) : f.signedMoney(v));

  const edges = steps.flatMap((s) => (s.tone === 'total' ? [] : [s.from, s.to]));
  const lowest = Math.min(p.start, ...edges.map(scale));
  const highest = Math.max(p.start, ...edges.map(scale));
  const span = Math.max(highest - lowest, 1e-9);
  const rawStep = 0.76 * span;
  const step = percent ? rawStep : BlockMrrWaterfallData.niceStep(rawStep);
  const lo = percent ? lowest - 0.68 * span : Math.floor((lowest - 0.68 * span) / step) * step;
  const hi = lo + 3 * step;
  const at = (v: number) => ((scale(v) - lo) / (hi - lo)) * 100;
  const gridlines = [0, 1, 2, 3].map((i) => lo + i * step);

  const kind = kinds.find((k) => k.kind === model.selected) ?? {
    kind: 'new' as const,
    label: labels.new,
    title: labels.newTitle,
  };
  const list = p.accounts[kind.kind];
  const added = p.amounts.new + p.amounts.upgrades + p.amounts.returned;
  const removed = -(p.amounts.downgrades + p.amounts.left);
  const base = p.start === 0 ? 1 : p.start;
  const kept = ((p.start + p.amounts.downgrades + p.amounts.left) / base) * 100;
  const keptPlus =
    ((p.start + p.amounts.downgrades + p.amounts.left + p.amounts.upgrades) / base) * 100;
  const gain = removed === 0 ? 0 : added / removed;
  const rose = p.end >= p.start;
  const endingDeltaPct = BlockMrrWaterfallData.pctChange(p.end, p.start);

  return {
    labels,
    f,
    many,
    kinds,
    range: props.period ?? model.period,
    p,
    isEmpty,
    /** Shares of the start mean something only once there was revenue to start from. */
    hasStart: p.start > 0,
    percent,
    steps,
    scale,
    show,
    showSigned,
    lo,
    hi,
    step,
    at,
    gridlines,
    kind,
    list,
    added,
    removed,
    kept,
    keptPlus,
    gain,
    rose,
    endingDeltaPct,
    headline: BlockAnalytics.fill(rose ? labels.rose : labels.fell, {
      from: f.money(p.start),
      to: f.money(p.end),
    }),
    summary: BlockAnalytics.fill(labels.summary, {
      from: f.money(p.start),
      to: f.money(p.end),
      period: props.periodName,
      added: f.money(added),
      removed: f.money(removed),
    }),
  };
}

export type WaterfallView = ReturnType<typeof blockMrrWaterfallView>;
