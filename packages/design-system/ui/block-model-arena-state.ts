import { modelSlot } from '@repo/design-system/ui/block-ai-options';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import { blockModelArenaLabels } from '@repo/design-system/ui/block-model-arena-options';
import type {
  ArenaAnswer,
  ArenaVote,
  BlockModelArenaOptions,
} from '@repo/design-system/ui/block-model-arena-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const voteSchema = Schema.Literals(['a', 'b', 'tie']);

export const BlockModelArenaMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Preset: { index: Schema.Number },
  HideChanged: { hide: Schema.Boolean },
  Ran: {},
  Stopped: {},
  Voted: { vote: voteSchema },
  NextRound: {},
  Retried: {},
});

const Events = UiSchema.TaggedEnum({
  Run: { prompt: Schema.String },
  Stop: {},
  Vote: { vote: voteSchema },
  NextRound: {},
  RetryAsked: {},
});

const answerSchema = Schema.Struct({
  modelId: Schema.String,
  text: Schema.String,
  status: Schema.Literals(['thinking', 'writing', 'done', 'stopped', 'error']),
});

export const blockModelArenaSpec = {
  name: 'DesignSystemBlockModelArena',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    models: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        name: Schema.String,
        maker: Schema.String,
        blurb: Schema.String,
      }),
    ),
    standings: Schema.Array(
      Schema.Struct({ modelId: Schema.String, rating: Schema.Number, votes: Schema.Number }),
    ),
    presets: Schema.Array(Schema.Struct({ label: Schema.String, prompt: Schema.String })),
    round: Schema.NullOr(
      Schema.Struct({ prompt: Schema.String, a: answerSchema, b: answerSchema }),
    ),
    vote: Schema.NullOr(voteSchema),
    votePending: Schema.Boolean,
    defaultPrompt: Schema.String,
    defaultHideNames: Schema.Boolean,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    prompt: Schema.String,
    hide: Schema.Boolean,
    /** The vote last pressed, so its button alone shows the wait. */
    pressed: Schema.NullOr(voteSchema),
  }),
  message: BlockModelArenaMessage,
  events: Events,
} as const;

type Props = typeof blockModelArenaSpec.props.Type;
type Model = typeof blockModelArenaSpec.model.Type;
type Message = typeof BlockModelArenaMessage.Type;
type Update = Component.Update<Model, Message, typeof Events.Type, Props>;

const definition = Component.define(blockModelArenaSpec);

/** Where the round on screen stands: none yet, answers coming, both in, or stopped. */
export function arenaPhase(round: Props['round']): 'idle' | 'live' | 'done' | 'stopped' {
  if (round === null) {
    return 'idle';
  }
  const answers = [round.a, round.b];
  if (answers.some((x) => x.status === 'thinking' || x.status === 'writing')) {
    return 'live';
  }
  return answers.some((x) => x.status === 'stopped') ? 'stopped' : 'done';
}

const update = definition.update({
  Typed: ($, { value }) => $.evolve({ prompt: value }),
  Preset: ($, { index }) => $.evolve({ prompt: $.props.presets[index]?.prompt ?? $.model.prompt }),
  HideChanged: ($, { hide }) => $.evolve({ hide }),
  Ran: ($) => {
    const prompt = $.model.prompt.trim();
    return prompt === '' || arenaPhase($.props.round) === 'live'
      ? $.model
      : $.emit(Events.Run({ prompt }));
  },
  Stopped: ($) => (arenaPhase($.props.round) === 'live' ? $.emit(Events.Stop()) : $.model),
  Voted: ($, { vote }) =>
    arenaPhase($.props.round) !== 'done' || $.props.vote !== null || $.props.votePending
      ? $.model
      : $.evolve({ pressed: vote }).emit(Events.Vote({ vote })),
  NextRound: ($) => $.emit(Events.NextRound()),
  Retried: ($) => $.emit(Events.RetryAsked()),
});

export const blockModelArenaState = {
  init: definition.init(($) => ({
    prompt: $.props.defaultPrompt,
    hide: $.props.defaultHideNames,
    pressed: null,
  })),
  update: ($: Update, message: Message) => update($, message),
};

/** What `BlockModelArena(h, options)` hands the component as props. */
export const blockModelArenaProps = <M>(options: BlockModelArenaOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  models: options.models,
  standings: options.standings,
  presets: options.presets ?? [],
  round: options.round ?? null,
  vote: options.vote ?? null,
  votePending: options.votePending === true,
  defaultPrompt: options.defaultPrompt ?? '',
  defaultHideNames: options.defaultHideNames ?? true,
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockModelArenaEmit = <M>(options: BlockModelArenaOptions<M>) => ({
  Run: ({ prompt }: { readonly prompt: string }) => options.onRun?.(prompt),
  Stop: () => options.onStop?.(),
  Vote: ({ vote }: { readonly vote: ArenaVote }) => options.onVote?.(vote),
  NextRound: () => options.onNextRound?.(),
  RetryAsked: () => options.onRetry?.(),
});

/** What both views read: the words, the phase, the ranked standings and each answer's state. */
export function blockModelArenaView(props: Props, model: Model) {
  const l = BlockAnalytics.withLabels(blockModelArenaLabels, props.labels);
  const phase = arenaPhase(props.round);
  const live = phase === 'live';
  const revealed = props.vote !== null || !model.hide;
  const int = BlockAnalytics.count(props.locale);
  const plural = new Intl.PluralRules(props.locale);
  const votesText = (n: number) =>
    BlockAnalytics.fill(plural.select(n) === 'one' ? l.voteOne : l.voteMany, { votes: int(n) });
  const nameOf = (id: string) => props.models.find((m) => m.id === id)?.name ?? id;
  const ranked = props.standings.toSorted((x, y) => y.rating - x.rating);
  const top = ranked[0]?.rating ?? 0;
  const bottom = ranked.at(-1)?.rating ?? 0;
  /** A bar's share of its track: the lowest rating keeps a sliver, the highest fills it. */
  const barShare = (rating: number) =>
    Math.round(10 + ((rating - bottom) / Math.max(1, top - bottom)) * 90);

  const statusText = (answer: ArenaAnswer | undefined) => {
    if (answer === undefined) {
      return '';
    }
    const words: globalThis.Record<ArenaAnswer['status'], string> = {
      thinking: l.thinking,
      writing: l.writing,
      done: l.done,
      stopped: l.stopped,
      error: l.failed,
    };
    return words[answer.status];
  };

  const answers = props.round === null ? [] : [props.round.a, props.round.b];
  let verdict = '';
  if (props.vote === 'tie') {
    verdict = l.votedTie;
  } else if (props.vote !== null && props.round !== null) {
    verdict = BlockAnalytics.fill(l.votedFor, { model: nameOf(props.round[props.vote].modelId) });
  }
  let announcement = '';
  if (live) {
    announcement = answers.every((x) => x.status === 'thinking') ? l.bothThinking : l.bothWriting;
  } else if (phase === 'done') {
    announcement = props.vote === null ? l.ready : verdict;
  } else if (phase === 'stopped') {
    announcement = l.stopped;
  }

  return {
    l,
    phase,
    live,
    revealed,
    ranked,
    barShare,
    statusText,
    verdict,
    announcement,
    nameOf,
    slotOf: (id: string) => modelSlot(props.models, id),
    rankLabel: (s: (typeof ranked)[number]) =>
      BlockAnalytics.fill(l.rank, {
        model: nameOf(s.modelId),
        rating: int(s.rating),
        votes: votesText(s.votes),
      }),
    rating: (n: number) => int(n),
    canVote: phase === 'done' && props.vote === null && !props.votePending,
  };
}
