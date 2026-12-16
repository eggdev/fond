import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import { budgetVarianceLabels } from '@repo/design-system/ui/block-budget-variance-options';
import type {
  BlockBudgetVarianceLabels,
  BlockBudgetVarianceOptions,
} from '@repo/design-system/ui/block-budget-variance-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockBudgetVarianceMessage = UiSchema.TaggedEnum({
  PickedPeriod: { period: Schema.String },
  Toggled: { id: Schema.String },
  Retried: {},
});

const BlockBudgetVarianceEvents = UiSchema.TaggedEnum({
  PeriodChanged: { period: Schema.String },
  RetryAsked: {},
});

const lineSchema = Schema.Struct({
  name: Schema.String,
  budget: Schema.Number,
  actual: Schema.Number,
});

export const blockBudgetVarianceSpec = {
  name: 'DesignSystemBlockBudgetVariance',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    totalLabel: Schema.String,
    currency: Schema.String,
    teams: Schema.Array(
      Schema.Struct({ id: Schema.String, name: Schema.String, lines: Schema.Array(lineSchema) }),
    ),
    periods: Schema.Array(Schema.Struct({ value: Schema.String, label: Schema.String })),
    period: Schema.optional(Schema.String),
    defaultPeriod: Schema.String,
    defaultOpenTeam: Schema.String,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({ period: Schema.String, open: Schema.String }),
  message: BlockBudgetVarianceMessage,
  events: BlockBudgetVarianceEvents,
} as const;

type Props = typeof blockBudgetVarianceSpec.props.Type;
type Model = typeof blockBudgetVarianceSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof BlockBudgetVarianceMessage.Type,
  typeof BlockBudgetVarianceEvents.Type,
  Props
>;

const definition = Component.define(blockBudgetVarianceSpec);

export const blockBudgetVarianceState = {
  init: definition.init(($) => ({
    period: $.props.defaultPeriod,
    open: $.props.defaultOpenTeam,
  })),
  update: ($: Update, message: typeof BlockBudgetVarianceMessage.Type) =>
    BlockBudgetVarianceMessage.match(message, {
      PickedPeriod: ({ period }) =>
        $.evolve({ period }).emit(BlockBudgetVarianceEvents.PeriodChanged({ period })),
      Toggled: ({ id }) => $.evolve({ open: $.model.open === id ? '' : id }),
      Retried: () => $.emit(BlockBudgetVarianceEvents.RetryAsked()),
    }),
};

/** What `BlockBudgetVariance(h, options)` hands the component as props. */
export const blockBudgetVarianceProps = <M>(options: BlockBudgetVarianceOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  totalLabel: options.totalLabel,
  currency: options.currency,
  teams: options.teams,
  periods: options.periods,
  ...(options.period === undefined ? {} : { period: options.period }),
  defaultPeriod: options.defaultPeriod ?? options.periods[0]?.value ?? '',
  defaultOpenTeam: options.defaultOpenTeam ?? options.teams[0]?.id ?? '',
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockBudgetVarianceEmit = <M>(options: BlockBudgetVarianceOptions<M>) => ({
  PeriodChanged: ({ period }: { period: string }) => options.onPeriodChange?.(period),
  RetryAsked: () => options.onRetry?.(),
});

/** Spend, budget and the variance between them. */
export type Figures = {
  readonly actual: number;
  readonly budget: number;
  readonly variance: number;
  /** Variance as a share of the budget, in percent, unsigned. */
  readonly pct: number;
  readonly over: boolean;
};

export const figuresOf = (actual: number, budget: number): Figures => ({
  actual,
  budget,
  variance: actual - budget,
  pct: budget === 0 ? 0 : (Math.abs(actual - budget) / budget) * 100,
  over: actual > budget,
});

const sum = (values: ReadonlyArray<number>): number => values.reduce((a, b) => a + b, 0);

/** The track runs to 125% of the budget, with a tick at the budget itself. */
const TRACK_MAX = 1.25;
/** Where the budget tick sits on the track, in percent. */
export const TICK_AT = 80;

/** The filled share up to the budget and the share past it, each in percent of the track. */
export function barShares(f: Figures): { readonly fill: number; readonly over: number } {
  // Spend with no budget at all is wholly over it: the bar runs to the end of the track.
  const unbudgeted = f.actual > 0 ? TRACK_MAX : 0;
  const ratio = f.budget === 0 ? unbudgeted : f.actual / f.budget;
  return {
    fill: (Math.min(ratio, 1) / TRACK_MAX) * 100,
    over: (Math.max(0, Math.min(ratio, TRACK_MAX) - 1) / TRACK_MAX) * 100,
  };
}

/** The words a figure prints: the spend, the budget, the signed variance and its share. */
export type FigureText = {
  readonly actual: string;
  readonly budget: string;
  readonly signed: string;
  readonly share: string;
  /** What a screen reader says for the row. */
  readonly summary: string;
};

const shareText = (f: Figures, pct: (n: number) => string, labels: BlockBudgetVarianceLabels) => {
  if (f.budget === 0) {
    return f.actual > 0 ? labels.noBudget : labels.onBudget;
  }
  if (f.variance === 0) {
    return labels.onBudget;
  }
  return `${pct(f.pct)} ${f.over ? labels.over : labels.under}`;
};

/** How a row stands against its budget, in the words its visible text uses. */
const standing = (f: Figures, money: (n: number) => string, labels: BlockBudgetVarianceLabels) => {
  if (f.budget === 0 && f.actual > 0) {
    return labels.noBudget;
  }
  if (f.variance === 0) {
    return labels.onBudget;
  }
  return `${money(Math.abs(f.variance))} ${f.over ? labels.overBudget : labels.underBudget}`;
};

const figureText =
  (money: (n: number) => string, pct: (n: number) => string, labels: BlockBudgetVarianceLabels) =>
  (f: Figures, name: string): FigureText => ({
    actual: money(f.actual),
    budget: money(f.budget),
    signed:
      f.variance === 0 ? money(0) : `${f.variance < 0 ? '−' : '+'}${money(Math.abs(f.variance))}`,
    share: shareText(f, pct, labels),
    summary: `${name}, ${money(f.actual)} ${labels.of} ${money(f.budget)}, ${standing(f, money, labels)}`,
  });

/** The period, the total, each team with its slot, figures and lines, and the axis labels. */
export function blockBudgetVarianceView(props: Props, model: Model) {
  const period = props.period ?? model.period;
  const labels = BlockAnalytics.withLabels(budgetVarianceLabels, props.labels);
  const text = figureText(
    BlockAnalytics.compactMoney(props.locale, props.currency),
    BlockAnalytics.percent(props.locale),
    labels,
  );
  const teams = props.teams.map((team, index) => {
    const lines = team.lines.map((line) => {
      const figures = figuresOf(line.actual, line.budget);
      return { line, figures, text: text(figures, line.name) };
    });
    const figures = figuresOf(
      sum(team.lines.map((l) => l.actual)),
      sum(team.lines.map((l) => l.budget)),
    );
    return {
      team,
      slot: BlockAnalytics.slotAt(index),
      figures,
      text: text(figures, team.name),
      open: model.open === team.id,
      lines,
    };
  });
  const total = figuresOf(
    sum(teams.map((t) => t.figures.actual)),
    sum(teams.map((t) => t.figures.budget)),
  );
  const whole = BlockAnalytics.percent(props.locale, 0);
  // The same three labels at every width: 125% at the track's end would crowd 100% on a phone.
  const axis = [
    { label: whole(0), at: 0, align: 'start' },
    { label: whole(50), at: 40, align: 'center' },
    { label: whole(100), at: 80, align: 'center' },
  ] as const;
  return { period, labels, total, totalText: text(total, props.totalLabel), teams, axis };
}
