import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockUsageForecastData from '@repo/design-system/ui/block-usage-forecast-data';
import { usageForecastLabels } from '@repo/design-system/ui/block-usage-forecast-options';
import type { BlockUsageForecastOptions } from '@repo/design-system/ui/block-usage-forecast-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockUsageForecastMessage = UiSchema.TaggedEnum({
  PickedTab: { tab: Schema.String },
  SetBudget: { value: Schema.Number },
  StepBudget: { delta: Schema.Number },
  HoveredDay: { index: Schema.Number },
  FocusedDay: { index: Schema.Number },
  BlurredChart: {},
  Measured: { width: Schema.Number, height: Schema.Number },
  Retried: {},
});

const BlockUsageForecastEvents = UiSchema.TaggedEnum({
  BudgetChanged: { meter: Schema.String, budget: Schema.Number },
  RetryAsked: {},
});

const meterSchema = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  noun: Schema.String,
  unit: Schema.String,
  start: Schema.String,
  days: Schema.Number,
  actual: Schema.Array(Schema.Number),
  projected: Schema.Number,
  low: Schema.Number,
  high: Schema.Number,
  budget: Schema.Number,
  budgetStep: Schema.Number,
  axisMax: Schema.Number,
  axisStep: Schema.Number,
  overageRate: Schema.Number,
});

export const blockUsageForecastSpec = {
  name: 'DesignSystemBlockUsageForecast',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    meters: Schema.Array(meterSchema),
    defaultMeter: Schema.String,
    currency: Schema.String,
    pendingBudget: Schema.String,
    budgetErrorMeter: Schema.String,
    budgetError: Schema.String,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    tab: Schema.String,
    hoverIndex: Schema.Number,
    focusIndex: Schema.Number,
    plotWidth: Schema.Number,
    plotHeight: Schema.Number,
  }),
  message: BlockUsageForecastMessage,
  events: BlockUsageForecastEvents,
} as const;

type Props = typeof blockUsageForecastSpec.props.Type;
type Model = typeof blockUsageForecastSpec.model.Type;
const Message = BlockUsageForecastMessage;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  typeof BlockUsageForecastEvents.Type,
  Props
>;

const definition = Component.define(blockUsageForecastSpec);

const meterOf = (props: Props, tab: string) =>
  props.meters.find((m) => m.id === tab) ?? props.meters[0];

/** The budget, snapped to the meter's step and kept on the axis, as an event for the caller. */
const changeBudget = ($: Update, value: number) => {
  const meter = meterOf($.props, $.model.tab);
  if (meter === undefined) {
    return $.model;
  }
  const budget = BlockUsageForecastData.clamp(
    Math.round(value / meter.budgetStep) * meter.budgetStep,
    meter.budgetStep,
    meter.axisMax,
  );
  return budget === meter.budget
    ? $.model
    : $.emit(BlockUsageForecastEvents.BudgetChanged({ meter: meter.id, budget }));
};

export const blockUsageForecastState = {
  init: definition.init(($) => ({
    tab: $.props.defaultMeter,
    hoverIndex: -1,
    focusIndex: -1,
    plotWidth: 320,
    plotHeight: 220,
  })),
  update: ($: Update, message: typeof Message.Type) => {
    const days = meterOf($.props, $.model.tab)?.days ?? 1;
    return Message.match(message, {
      PickedTab: ({ tab }) => $.evolve({ tab, hoverIndex: -1, focusIndex: -1 }),
      SetBudget: ({ value }) => changeBudget($, value),
      StepBudget: ({ delta }) =>
        changeBudget($, (meterOf($.props, $.model.tab)?.budget ?? 0) + delta),
      HoveredDay: ({ index }) =>
        $.evolve({ hoverIndex: index < 0 ? -1 : BlockUsageForecastData.clamp(index, 0, days - 1) }),
      FocusedDay: ({ index }) =>
        $.evolve({ focusIndex: BlockUsageForecastData.clamp(index, 0, days - 1), hoverIndex: -1 }),
      BlurredChart: () => $.evolve({ focusIndex: -1 }),
      Measured: ({ width, height }) =>
        width === $.model.plotWidth && height === $.model.plotHeight
          ? $.model
          : $.evolve({ plotWidth: Math.max(1, width), plotHeight: Math.max(1, height) }),
      Retried: () => $.emit(BlockUsageForecastEvents.RetryAsked()),
    });
  },
};

/** The meter's last budget save failed and no retry is on its way: the note and error border show. */
export const budgetFailed = (
  props: {
    readonly budgetError: string;
    readonly budgetErrorMeter: string;
    readonly pendingBudget: string;
  },
  meter: string,
) => props.budgetError !== '' && props.budgetErrorMeter === meter && props.pendingBudget !== meter;

/** A failed save to tell the person about, whichever meter is on screen: none while its retry saves. */
export const budgetNoteShown = (props: {
  readonly budgetError: string;
  readonly budgetErrorMeter: string;
  readonly pendingBudget: string;
}) => props.budgetError !== '' && props.pendingBudget !== props.budgetErrorMeter;

/** What `BlockUsageForecast(h, options)` hands the component as props. */
export const blockUsageForecastProps = <M>(options: BlockUsageForecastOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  meters: options.meters,
  defaultMeter: options.defaultMeter ?? options.meters[0]?.id ?? '',
  currency: options.currency,
  pendingBudget: options.pendingBudget ?? '',
  budgetErrorMeter: options.budgetError?.meter ?? '',
  budgetError: options.budgetError?.message ?? '',
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockUsageForecastEmit = <M>(options: BlockUsageForecastOptions<M>) => ({
  BudgetChanged: (change: { meter: string; budget: number }) => options.onBudgetChange?.(change),
  RetryAsked: () => options.onRetry?.(),
});

/** The formatters and words a view prints with, in the caller's locale. */
export const usageText = (props: Props) => {
  const labels = BlockAnalytics.withLabels(usageForecastLabels, props.labels);
  const int = BlockAnalytics.count(props.locale);
  const money = new Intl.NumberFormat(props.locale, {
    style: 'currency',
    currency: props.currency,
  });
  const short = new Intl.NumberFormat(props.locale, { notation: 'compact' });
  const monthDay = new Intl.DateTimeFormat(props.locale, { month: 'short', day: 'numeric' });
  const longDay = new Intl.DateTimeFormat(props.locale, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  return {
    labels,
    int,
    pct: BlockAnalytics.percent(props.locale),
    money: (n: number) => money.format(n),
    short: (n: number) => short.format(n),
    monthDay: (d: Date) => monthDay.format(d),
    longDay: (d: Date) => longDay.format(d),
  };
};
export type UsageText = ReturnType<typeof usageText>;

/** Derived view model for `BlockUsageForecast`, shared by web and native. */
export function blockUsageForecastView(props: Props, model: Model) {
  const t = usageText(props);
  const meter = meterOf(props, model.tab);
  if (meter === undefined) {
    return null;
  }
  const usage = BlockUsageForecastData.usageOf(meter);
  const rows = BlockUsageForecastData.buildRows(meter);
  const today = meter.actual.length;
  const { budget } = meter;
  const crossing = BlockUsageForecastData.crossingOf(rows, budget, today);
  const crossDate = crossing === null ? undefined : rows[crossing.day - 1]?.date;
  const headline =
    crossing === null || crossDate === undefined
      ? BlockAnalytics.fill(t.labels.headlineUnder, { noun: usage.noun })
      : BlockAnalytics.fill(crossing.passed ? t.labels.headlinePassed : t.labels.headlineReach, {
          noun: usage.noun,
          date: t.monthDay(crossDate),
        });
  const usedPct = budget === 0 ? 0 : (usage.used / budget) * 100;
  const costMid = BlockUsageForecastData.costOf(usage, usage.projected, budget);
  const costLow = BlockUsageForecastData.costOf(usage, usage.low, budget);
  const costHigh = BlockUsageForecastData.costOf(usage, usage.high, budget);
  const ticks = [0, 1, 2, 3].map((i) => i * usage.tick);
  const activeIndex = model.hoverIndex >= 0 ? model.hoverIndex : model.focusIndex;
  const activeRow = activeIndex >= 0 ? rows[activeIndex] : undefined;
  return {
    t,
    usage,
    rows,
    today,
    budget,
    crossing,
    headline,
    usedPct,
    costMid,
    costLow,
    costHigh,
    noExtra: costHigh === 0,
    ticks,
    activeIndex,
    activeRow,
    handleText: `${t.int(budget)} ${usage.unit}. ${headline}`,
    lastDate: rows.at(-1)?.date ?? new Date(0),
  };
}
export type UsageView = NonNullable<ReturnType<typeof blockUsageForecastView>>;
