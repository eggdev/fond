import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiAnswerData from '@repo/design-system/ui/block-ai-answer-data';
import { defaultAnswerWordMs } from '@repo/design-system/ui/block-ai-answer-options';
import * as BlockReplyCopy from '@repo/design-system/ui/block-reply-copy';
import * as CopyState from '@repo/design-system/ui/copy-state';
import { Effect, Match, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const AnswerMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Asked: { topic: Schema.Number, question: Schema.String },
  Submitted: {},
  Regenerated: { variant: Schema.String },
  Stopped: {},
  Tick: {},
  ToggledThought: {},
  ToggledSources: {},
  Cited: { n: Schema.Number },
  Rated: { rating: Schema.Literals(['up', 'down']) },
  NewThread: {},
  Copy: { id: Schema.String, value: Schema.String },
  Copied: { id: Schema.String },
  CopyReset: { generation: Schema.Number },
});

const Rating = Schema.Literals(['', 'up', 'down']);

export const answerSpec = {
  name: 'DesignSystemBlockAiAnswer',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    wordMs: Schema.optional(Schema.Number),
    writeText: Schema.optional(CopyState.ClipboardWriter),
  }),
  model: Schema.Struct({
    /** -1: no thread yet. 0: the main answer. 1 to 3: a related question. 4: a typed follow-up. */
    topic: Schema.Number,
    question: Schema.String,
    variant: Schema.String,
    draft: Schema.String,
    live: Schema.Boolean,
    tick: Schema.Number,
    run: Schema.Number,
    /** Units on screen once the answer stopped early; -1 when all of them are. */
    shown: Schema.Number,
    stopped: Schema.Boolean,
    thought: Schema.Boolean,
    sources: Schema.Boolean,
    lit: Schema.Number,
    rating: Rating,
    /** The id of the button that has just copied, or "". */
    copied: Schema.String,
    copyGeneration: Schema.Number,
  }),
  message: AnswerMessage,
} as const;

export type AnswerModel = typeof answerSpec.model.Type;
type Update = Component.Update<
  AnswerModel,
  typeof AnswerMessage.Type,
  never,
  typeof answerSpec.props.Type
>;

const copyAnswer = BlockReplyCopy.makeReplyCopy('BlockAiAnswerCopy', (id) =>
  AnswerMessage.Copied({ id }),
);

/** What a fresh answer starts from: nothing shown, nothing opened or rated. */
const fresh = {
  live: true,
  tick: 0,
  shown: 0,
  stopped: false,
  thought: false,
  sources: false,
  lit: 0,
  rating: '' as const,
};

const ask = ($: Update, topic: number, question: string) => {
  const m = $.model;
  if (m.live) {
    return m;
  }
  return $.evolve({ topic, question, variant: 'full', draft: '', run: m.run + 1, ...fresh });
};

type Msg = typeof AnswerMessage.Type;

type ThreadMsg = Extract<
  Msg,
  { _tag: 'Typed' | 'Asked' | 'Submitted' | 'Regenerated' | 'Stopped' | 'Tick' | 'NewThread' }
>;

type PartsMsg = Extract<
  Msg,
  {
    _tag: 'ToggledThought' | 'ToggledSources' | 'Cited' | 'Rated' | 'Copy' | 'Copied' | 'CopyReset';
  }
>;

/** The messages that change the thread itself: a question, a new run, Stop and the beats. */
const thread = ($: Update, message: ThreadMsg) => {
  const m = $.model;
  return Match.value(message).pipe(
    Match.tagsExhaustive({
      Typed: ({ value }) => $.evolve({ draft: value }),
      Asked: ({ topic, question }) => ask($, topic, question),
      Submitted: () => {
        const text = m.draft.trim();
        return text === '' || m.live ? m : ask($, BlockAiAnswerData.topicFor(text), text);
      },
      Regenerated: ({ variant }) => {
        if (m.live || m.topic < 0) {
          return m;
        }
        return $.evolve({ variant, run: m.run + 1, ...fresh });
      },
      Stopped: () =>
        m.live
          ? $.evolve({
              live: false,
              stopped: true,
              shown: Math.max(0, m.tick - BlockAiAnswerData.LEAD),
            })
          : m,
      Tick: () => {
        if (!m.live) {
          return m;
        }
        const total =
          BlockAiAnswerData.LEAD + BlockAiAnswerData.unitsOfAnswer(m.topic, m.question, m.variant);
        const tick = m.tick + 1;
        return tick >= total
          ? $.evolve({ live: false, shown: -1, tick: total })
          : $.evolve({ tick });
      },
      NewThread: () =>
        $.evolve({
          topic: -1,
          question: '',
          live: false,
          tick: 0,
          shown: -1,
          stopped: false,
          thought: false,
          sources: false,
          lit: 0,
          rating: '',
          draft: '',
          run: m.run + 1,
        }),
    }),
  );
};

/** The messages that change what is open or marked on the answer, and Copy. */
const parts = ($: Update, message: PartsMsg) => {
  const m = $.model;
  return Match.value(message).pipe(
    Match.tagsExhaustive({
      ToggledThought: () => $.evolve({ thought: !m.thought }),
      ToggledSources: () => $.evolve({ sources: !m.sources, lit: m.sources ? 0 : m.lit }),
      Cited: ({ n }) => $.evolve({ sources: true, lit: n }),
      Rated: ({ rating }) => $.evolve({ rating: m.rating === rating ? '' : rating }),
      Copy: ({ id, value }) => $.run(copyAnswer.make({ id, value, writeText: $.props.writeText })),
      Copied: ({ id }) =>
        id === '' ? m : $.evolve({ copied: id, copyGeneration: m.copyGeneration + 1 }),
      CopyReset: ({ generation }) =>
        generation === m.copyGeneration ? $.evolve({ copied: '' }) : m,
    }),
  );
};

export const answerState = {
  init: (): AnswerModel => ({
    topic: 0,
    question: BlockAiAnswerData.MAIN.question,
    variant: 'full',
    draft: '',
    live: false,
    tick: 0,
    run: 0,
    shown: -1,
    stopped: false,
    thought: false,
    sources: false,
    lit: 0,
    rating: '',
    copied: '',
    copyGeneration: 0,
  }),
  update: ($: Update, message: Msg) =>
    AnswerMessage.match(message, {
      Typed: (msg) => thread($, msg),
      Asked: (msg) => thread($, msg),
      Submitted: (msg) => thread($, msg),
      Regenerated: (msg) => thread($, msg),
      Stopped: (msg) => thread($, msg),
      Tick: (msg) => thread($, msg),
      NewThread: (msg) => thread($, msg),
      ToggledThought: (msg) => parts($, msg),
      ToggledSources: (msg) => parts($, msg),
      Cited: (msg) => parts($, msg),
      Rated: (msg) => parts($, msg),
      Copy: (msg) => parts($, msg),
      Copied: (msg) => parts($, msg),
      CopyReset: (msg) => parts($, msg),
    }),
  /** One word at a time while an answer streams: Stop or Escape ends the beats at once. */
  subscriptions: ({
    model,
    props,
  }: {
    readonly model: AnswerModel;
    readonly props: { readonly wordMs?: number | undefined };
  }) => [
    AgentKit.beatSubscription(
      'block-ai-answer-word',
      model.live,
      [model.run, model.tick],
      props.wordMs ?? defaultAnswerWordMs,
      AnswerMessage.Tick(),
    ),
    model.copied !== '' &&
      Subscription.make('block-ai-answer-copied', model.copyGeneration, (generation) =>
        Stream.fromEffect(Effect.sleep(BlockReplyCopy.COPIED_MS)).pipe(
          Stream.as(AnswerMessage.CopyReset({ generation })),
        ),
      ),
  ],
};

/** What a view draws from the model. */
export const answerView = (model: AnswerModel) => {
  const has = model.topic >= 0;
  const units = has
    ? BlockAiAnswerData.unitsOfAnswer(model.topic, model.question, model.variant)
    : 0;
  const thinking = model.live && model.tick <= BlockAiAnswerData.LEAD;
  let count = units;
  if (model.live) {
    count = Math.max(0, model.tick - BlockAiAnswerData.LEAD);
  } else if (model.shown >= 0) {
    count = model.shown;
  }
  const complete =
    has && !model.live && !model.stopped && (model.shown < 0 || model.shown >= units);
  let status = '';
  if (thinking) {
    status = 'Reading sources';
  } else if (model.live) {
    status = 'Writing the answer';
  } else if (complete) {
    status = 'Answer ready';
  } else if (model.stopped) {
    status = 'Stopped';
  }
  return { has, units, thinking, count, complete, status };
};
