import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import { blockLeadScoringLabels } from '@repo/design-system/ui/block-lead-scoring-options';
import type { BlockLeadScoringOptions } from '@repo/design-system/ui/block-lead-scoring-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const sortSchema = Schema.Literals(['score', 'newest']);

export const BlockLeadScoringMessage = UiSchema.TaggedEnum({
  Sort: { by: sortSchema },
  Toggled: { id: Schema.String },
  Rescore: {},
  Stopped: {},
  Send: { id: Schema.String },
  Retried: {},
});

const Events = UiSchema.TaggedEnum({
  Rescore: {},
  StopRescore: {},
  Send: { id: Schema.String },
  RetryAsked: {},
});

export const blockLeadScoringSpec = {
  name: 'DesignSystemBlockLeadScoring',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    leads: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        name: Schema.String,
        role: Schema.String,
        why: Schema.String,
        receivedAt: Schema.String,
        tags: Schema.Array(Schema.String),
        scores: Schema.Array(Schema.Number),
        scoring: Schema.Boolean,
      }),
    ),
    factors: Schema.Array(Schema.String),
    strongAt: Schema.Number,
    now: Schema.String,
    destination: Schema.String,
    sentNote: Schema.String,
    sentIds: Schema.Array(Schema.String),
    pendingSendIds: Schema.Array(Schema.String),
    rescoring: Schema.Boolean,
    defaultSort: sortSchema,
    defaultOpenId: Schema.String,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({ sort: sortSchema, open: Schema.String }),
  message: BlockLeadScoringMessage,
  events: Events,
} as const;

type Props = typeof blockLeadScoringSpec.props.Type;
type Model = typeof blockLeadScoringSpec.model.Type;
type Message = typeof BlockLeadScoringMessage.Type;
type Update = Component.Update<Model, Message, typeof Events.Type, Props>;
type LeadData = Props['leads'][number];

const definition = Component.define(blockLeadScoringSpec);

const update = definition.update({
  Sort: ($, { by }) => $.evolve({ sort: by }),
  Toggled: ($, { id }) => $.evolve({ open: $.model.open === id ? '' : id }),
  Rescore: ($) => ($.props.rescoring ? $.model : $.emit(Events.Rescore())),
  Stopped: ($) => ($.props.rescoring ? $.emit(Events.StopRescore()) : $.model),
  Send: ($, { id }) =>
    $.props.sentIds.includes(id) || $.props.pendingSendIds.includes(id)
      ? $.model
      : $.emit(Events.Send({ id })),
  Retried: ($) => $.emit(Events.RetryAsked()),
});

export const blockLeadScoringState = {
  init: definition.init(($): Model => ({ sort: $.props.defaultSort, open: $.props.defaultOpenId })),
  update: ($: Update, message: Message) => update($, message),
};

/** What `BlockLeadScoring(h, options)` hands the component as props. */
export const blockLeadScoringProps = <M>(options: BlockLeadScoringOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  leads: options.leads.map((lead) => ({ ...lead, scoring: lead.scoring === true })),
  factors: options.factors,
  strongAt: options.strongAt ?? 80,
  now: options.now,
  destination: options.destination,
  sentNote: options.sentNote ?? '',
  sentIds: options.sentIds ?? [],
  pendingSendIds: options.pendingSendIds ?? [],
  rescoring: options.rescoring === true,
  defaultSort: options.defaultSort ?? 'score',
  defaultOpenId: options.defaultOpenId ?? '',
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockLeadScoringEmit = <M>(options: BlockLeadScoringOptions<M>) => ({
  Rescore: () => options.onRescore?.(),
  StopRescore: () => options.onStopRescore?.(),
  Send: ({ id }: { readonly id: string }) => options.onSend?.(id),
  RetryAsked: () => options.onRetry?.(),
});

/** A lead's overall score: the mean of its scores, rounded. */
export const leadOverall = (scores: ReadonlyArray<number>) =>
  Math.round(scores.reduce((a, b) => a + b, 0) / Math.max(1, scores.length));

/** How a score reads: a strong fit, worth a look, or weak. */
export const leadBand = (score: number, strongAt: number): 'good' | 'mid' | 'low' => {
  if (score >= strongAt) {
    return 'good';
  }
  return score >= strongAt - 20 ? 'mid' : 'low';
};

const scoreOf = (lead: LeadData) => leadOverall(lead.scores);

/** `12 min`, `3 hr`, `1 day`: how long ago a lead came in, in the locale given. */
const ageFormat = (locale: string | undefined, now: string) => {
  const unit = (u: 'minute' | 'hour' | 'day') =>
    new Intl.NumberFormat(locale, { style: 'unit', unit: u, unitDisplay: 'short' });
  const minute = unit('minute');
  const hour = unit('hour');
  const day = unit('day');
  const nowMs = Date.parse(now);
  return (iso: string) => {
    const minutes = Math.max(0, Math.round((nowMs - Date.parse(iso)) / 60_000));
    if (minutes < 60) {
      return minute.format(minutes);
    }
    return minutes < 24 * 60
      ? hour.format(Math.round(minutes / 60))
      : day.format(Math.round(minutes / (24 * 60)));
  };
};

/** What both views read: the words, the sorted leads and each lead's figures. */
export function blockLeadScoringView(props: Props, model: Model) {
  const l = BlockAnalytics.withLabels(blockLeadScoringLabels, props.labels);
  const int = BlockAnalytics.count(props.locale);
  const plural = new Intl.PluralRules(props.locale);
  const many = (n: number, one: string, other: string) =>
    BlockAnalytics.fill(plural.select(n) === 'one' ? one : other, { count: int(n) });
  const age = ageFormat(props.locale, props.now);
  const strong = props.leads.filter((lead) => scoreOf(lead) >= props.strongAt).length;
  const order = props.leads
    .map((lead, i) => ({ lead, i }))
    .toSorted((a, b) =>
      model.sort === 'score'
        ? scoreOf(b.lead) - scoreOf(a.lead) || a.i - b.i
        : Date.parse(b.lead.receivedAt) - Date.parse(a.lead.receivedAt) || a.i - b.i,
    )
    .map(({ lead }) => lead);
  const named = { destination: props.destination };
  return {
    l,
    order,
    summary: BlockAnalytics.fill(props.rescoring ? l.rescoringSummary : l.summary, {
      leads: many(props.leads.length, l.leadOne, l.leadMany),
      strong: many(strong, l.strongOne, l.strongMany),
    }),
    factors: props.factors.map((label, i) => ({ label, slot: BlockAnalytics.slotAt(i) })),
    lead: (lead: LeadData) => {
      const score = scoreOf(lead);
      const sent = props.sentIds.includes(lead.id);
      const sending = props.pendingSendIds.includes(lead.id);
      return {
        score,
        band: leadBand(score, props.strongAt),
        age: age(lead.receivedAt),
        initials: lead.name
          .split(/\s+/u)
          .map((part) => part[0] ?? '')
          .join('')
          .slice(0, 2)
          .toUpperCase(),
        sent,
        sending,
        scoreText: BlockAnalytics.fill(l.score, { score: int(score) }),
        whyText: BlockAnalytics.fill(l.why, { name: lead.name, score: int(score) }),
        send: BlockAnalytics.fill(sent ? l.sent : l.send, named),
        sendingText: BlockAnalytics.fill(l.sending, named),
        sendName: BlockAnalytics.fill(sent ? l.sentName : l.sendName, {
          ...named,
          name: lead.name,
        }),
      };
    },
  };
}
