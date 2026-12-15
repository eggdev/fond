import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const Phase = Schema.Literals(['idle', 'sent', 'reply1', 'reply2', 'done']);
export type Phase = typeof Phase.Type;

/** After a send: 500 ms to the first reply, 1400 ms to the second, 1200 ms to done. */
const nextPhase = {
  sent: { after: 500, phase: 'reply1' },
  reply1: { after: 1400, phase: 'reply2' },
  reply2: { after: 1200, phase: 'done' },
} as const satisfies Partial<globalThis.Record<Phase, { after: number; phase: Phase }>>;

export const ChatEntry = Schema.Struct({
  id: Schema.Number,
  role: Schema.Literals(['user', 'assistant']),
  /** The tool name, sub label and elapsed time of a reply. Empty for a prompt. */
  label: Schema.String,
  sub: Schema.String,
  meta: Schema.String,
  text: Schema.String,
});
export type ChatEntry = typeof ChatEntry.Type;

export const AgentChatMessage = UiSchema.TaggedEnum({
  TabSelected: { index: Schema.Number },
  Typed: { value: Schema.String },
  Submitted: {},
  Suggested: { text: Schema.String },
  Advanced: { from: Phase, at: Schema.Number },
});
export const AgentChatEvents = UiSchema.TaggedEnum({ Submitted: { value: Schema.String } });

export const agentChatSpec = {
  name: 'DesignSystemAgentChat',
  props: Schema.Struct({
    tabs: Schema.Array(Schema.String),
    placeholder: Schema.String,
    suggestions: Schema.Array(Schema.String),
    pace: Schema.Number,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    tab: Schema.Number,
    draft: Schema.String,
    phase: Phase,
    thread: Schema.Array(ChatEntry),
  }),
  message: AgentChatMessage,
  events: AgentChatEvents,
} as const;

type Model = typeof agentChatSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof AgentChatMessage.Type,
  typeof AgentChatEvents.Type,
  typeof agentChatSpec.props.Type
>;

const entry = (id: number, fields: Partial<ChatEntry>): ChatEntry => ({
  id,
  role: 'assistant',
  label: '',
  sub: '',
  meta: '',
  text: '',
  ...fields,
});

/** The thread a chat opens with: one finished exchange. */
export const seedThread: ReadonlyArray<ChatEntry> = [
  entry(0, { role: 'user', text: 'Compare mint chip to last summer' }),
  entry(1, {
    label: 'Sales History',
    sub: 'Flavor Data',
    meta: 'for 4s',
    text: 'Pulled 3 summers of mint chip sales for comparison.',
  }),
  entry(2, {
    label: 'Comparison',
    sub: 'Trend Detection',
    meta: 'for 2s',
    text: 'Mint chip is up 12% with stronger weekend peaks.',
  }),
];

/** A reply is under way from the send until the second reply settles. */
export const isBusy = (phase: Phase) => phase !== 'idle' && phase !== 'done';
export const canSend = (model: Pick<Model, 'draft' | 'phase'>) =>
  model.draft.trim().length > 0 && !isBusy(model.phase);

const replyFor = (prompt: string, step: 1 | 2, id: number) =>
  step === 1
    ? entry(id, {
        label: 'Sales History',
        sub: 'Flavor Data',
        meta: 'for 4s',
        text: `Pulled the latest sales for “${prompt}”.`,
      })
    : entry(id, {
        label: 'Comparison',
        sub: 'Trend Detection',
        meta: 'for 2s',
        text: 'Compared with last summer: up 12% with stronger weekend peaks.',
      });

const send = ($: Update, text: string, clearDraft: boolean) => {
  const value = text.trim();
  const { model } = $;
  if (value.length === 0 || isBusy(model.phase)) {
    return model;
  }
  const sent = entry(model.thread.length, { role: 'user', text: value });
  return $.evolve({
    thread: [...model.thread, sent],
    draft: clearDraft ? '' : model.draft,
    phase: 'sent',
  }).emit(AgentChatEvents.Submitted({ value }));
};

const stepFor = (phase: Phase) => {
  if (phase === 'sent') {
    return nextPhase.sent;
  }
  if (phase === 'reply1') {
    return nextPhase.reply1;
  }
  if (phase === 'reply2') {
    return nextPhase.reply2;
  }
  return null;
};

const advance = ($: Update, from: Phase, at: number) => {
  const { model } = $;
  const step = stepFor(from);
  if (step === null || model.phase !== from || model.thread.length !== at) {
    return model;
  }
  const prompt = model.thread.toReversed().find((item) => item.role === 'user')?.text ?? '';
  if (from === 'reply2') {
    return $.evolve({ phase: step.phase });
  }
  const reply = replyFor(prompt, from === 'sent' ? 1 : 2, at);
  return $.evolve({ thread: [...model.thread, reply], phase: step.phase });
};

export const agentChatState = {
  init: (): Model => ({
    tab: 0,
    draft: '',
    phase: 'done',
    thread: [...seedThread],
  }),
  update: ($: Update, m: typeof AgentChatMessage.Type) =>
    AgentChatMessage.match(m, {
      TabSelected: ({ index }) => $.evolve({ tab: index }),
      Typed: ({ value }) => $.evolve({ draft: value }),
      Submitted: () => send($, $.model.draft, true),
      Suggested: ({ text }) => send($, text, false),
      Advanced: ({ from, at }) => advance($, from, at),
    }),
  /** One timer for the phase in play, keyed by the phase and the thread it will extend. */
  subscriptions: ({
    model,
    props,
  }: {
    readonly model: Model;
    readonly props: { readonly pace: number };
  }) => {
    const step = stepFor(model.phase);
    return [
      step !== null &&
        Subscription.make(
          'agent-chat-reply',
          [model.phase, model.thread.length, step.after] as const,
          ([from, at, after]) =>
            Stream.fromEffect(Effect.sleep(Math.round(after * props.pace))).pipe(
              Stream.as(AgentChatMessage.Advanced({ from, at })),
            ),
        ),
    ];
  },
};
