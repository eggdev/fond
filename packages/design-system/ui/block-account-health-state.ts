import * as BlockAccountHealthData from '@repo/design-system/ui/block-account-health-data';
import { accountHealthLabels } from '@repo/design-system/ui/block-account-health-options';
import type { BlockAccountHealthOptions } from '@repo/design-system/ui/block-account-health-options';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockAccountHealthMessage = UiSchema.TaggedEnum({
  ChangedPeriod: { value: Schema.String },
  Rewrite: {},
  AddedTask: {},
  Retried: {},
});

const BlockAccountHealthEvents = UiSchema.TaggedEnum({
  PeriodChanged: { period: Schema.String },
  RewriteAsked: {},
  TaskAdded: {},
  RetryAsked: {},
});

const IconSchema = Schema.Array(
  Schema.Tuple([
    Schema.String,
    Schema.Record(Schema.String, Schema.Union([Schema.String, Schema.Number, Schema.Undefined])),
  ]),
);

export const blockAccountHealthSpec = {
  name: 'DesignSystemBlockAccountHealth',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    score: Schema.Number,
    scoreChange: Schema.Number,
    renewal: Schema.Struct({
      date: Schema.String,
      daysLeft: Schema.Number,
      termDays: Schema.Number,
    }),
    signals: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        label: Schema.String,
        icon: IconSchema,
        value: Schema.String,
        status: Schema.Literals(['good', 'watch', 'risk']),
        change: Schema.Number,
        trend: Schema.Array(Schema.Number),
      }),
    ),
    periods: Schema.Array(Schema.Struct({ value: Schema.String, label: Schema.String })),
    period: Schema.optional(Schema.String),
    defaultPeriod: Schema.String,
    summary: Schema.String,
    writing: Schema.Boolean,
    canRewrite: Schema.Boolean,
    nextStep: Schema.String,
    taskAdded: Schema.Boolean,
    addingTask: Schema.Boolean,
    taskError: Schema.String,
    canAddTask: Schema.Boolean,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({ period: Schema.String }),
  message: BlockAccountHealthMessage,
  events: BlockAccountHealthEvents,
} as const;

type Props = typeof blockAccountHealthSpec.props.Type;
const definition = Component.define(blockAccountHealthSpec);
const Message = BlockAccountHealthMessage;
type Model = typeof blockAccountHealthSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  typeof BlockAccountHealthEvents.Type,
  Props
>;

export const blockAccountHealthState = {
  init: definition.init(($) => ({ period: $.props.defaultPeriod })),
  update: ($: Update, message: typeof Message.Type) =>
    Message.match(message, {
      ChangedPeriod: ({ value }) =>
        $.evolve({ period: value }).emit(BlockAccountHealthEvents.PeriodChanged({ period: value })),
      Rewrite: () => ($.props.writing ? $.model : $.emit(BlockAccountHealthEvents.RewriteAsked())),
      AddedTask: () =>
        $.props.taskAdded || $.props.addingTask
          ? $.model
          : $.emit(BlockAccountHealthEvents.TaskAdded()),
      Retried: () => $.emit(BlockAccountHealthEvents.RetryAsked()),
    }),
};

/** What `BlockAccountHealth(h, options)` hands the component as props. */
export const blockAccountHealthProps = <M>(options: BlockAccountHealthOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  score: options.score,
  scoreChange: options.scoreChange,
  renewal: options.renewal,
  signals: options.signals,
  periods: options.periods,
  ...(options.period === undefined ? {} : { period: options.period }),
  defaultPeriod: options.defaultPeriod ?? options.periods[0]?.value ?? '',
  summary: options.summary,
  writing: options.writing ?? false,
  canRewrite: options.onRewrite !== undefined,
  nextStep: options.nextStep,
  taskAdded: options.taskAdded ?? false,
  addingTask: options.addingTask ?? false,
  taskError: options.taskError ?? '',
  canAddTask: options.onAddTask !== undefined,
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockAccountHealthEmit = <M>(options: BlockAccountHealthOptions<M>) => ({
  PeriodChanged: ({ period }: { readonly period: string }) => options.onPeriodChange?.(period),
  RewriteAsked: () => options.onRewrite?.(),
  TaskAdded: () => options.onAddTask?.(),
  RetryAsked: () => options.onRetry?.(),
});

/** `2026-12-12` as a local date. */
const dayOf = (iso: string) => {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** What a view draws from the props and model: the period, the words and the figures. */
export function blockAccountHealthView(props: Props, model: Model) {
  const labels = BlockAnalytics.withLabels(accountHealthLabels, props.labels);
  const period = props.period ?? model.period;
  const periodLabel = props.periods.find((p) => p.value === period)?.label ?? period;
  const pct = BlockAnalytics.percent(props.locale, 1);
  const whole = BlockAnalytics.percent(props.locale, 0);
  const points = new Intl.NumberFormat(props.locale, { maximumFractionDigits: 0 });
  const status = BlockAccountHealthData.band(props.score);
  const statusWord = { good: labels.good, watch: labels.watch, risk: labels.risk };
  const elapsed = BlockAccountHealthData.elapsedPercent(
    props.renewal.daysLeft,
    props.renewal.termDays,
  );
  const date = new Intl.DateTimeFormat(props.locale, { month: 'short', day: 'numeric' }).format(
    dayOf(props.renewal.date),
  );
  const { scoreChange } = props;
  let scoreTemplate = labels.scoreSame;
  if (scoreChange < 0) {
    scoreTemplate = labels.scoreDown;
  } else if (scoreChange > 0) {
    scoreTemplate = labels.scoreUp;
  }
  return {
    labels,
    period,
    status,
    statusWord,
    elapsed,
    score: points.format(props.score),
    scoreSentence: BlockAnalytics.fill(scoreTemplate, {
      points: points.format(Math.abs(scoreChange)),
      period: periodLabel,
    }),
    renews: BlockAnalytics.fill(props.renewal.daysLeft === 1 ? labels.renewsOne : labels.renews, {
      date,
      days: points.format(props.renewal.daysLeft),
    }),
    termPassed: BlockAnalytics.fill(labels.termPassed, { pct: whole(elapsed) }),
    /** `12.6%`: a change without its sign, which the arrow carries. */
    changeText: (change: number) => pct(Math.abs(change)),
  };
}
