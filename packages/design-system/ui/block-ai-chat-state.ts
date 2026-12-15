import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiChatData from '@repo/design-system/ui/block-ai-chat-data';
import type { Chat, Turn } from '@repo/design-system/ui/block-ai-chat-data';
import { defaultChatWordMs } from '@repo/design-system/ui/block-ai-chat-options';
import * as BlockReplyCopy from '@repo/design-system/ui/block-reply-copy';
import * as CopyState from '@repo/design-system/ui/copy-state';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

const TurnSchema = Schema.Struct({
  id: Schema.Number,
  q: Schema.String,
  reply: Schema.Number,
  shown: Schema.Number,
  rating: Schema.Literals(['', 'up', 'down']),
  thought: Schema.Boolean,
  sources: Schema.Boolean,
  lit: Schema.Number,
  stopped: Schema.Boolean,
});
const ChatSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  turns: Schema.Array(TurnSchema),
});

export const ChatMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Submitted: {},
  Stopped: {},
  Tick: {},
  Retried: { turn: Schema.Number },
  Rated: { turn: Schema.Number, rating: Schema.Literals(['up', 'down']) },
  ToggledThought: { turn: Schema.Number },
  ToggledSources: { turn: Schema.Number },
  Cited: { turn: Schema.Number, n: Schema.Number },
  EditStarted: { turn: Schema.Number },
  EditTyped: { value: Schema.String },
  EditCancelled: {},
  EditSent: {},
  PickedChat: { id: Schema.String },
  NewChat: {},
  PickedModel: { id: Schema.String },
  Copy: { id: Schema.String, value: Schema.String },
  Copied: { id: Schema.String },
  CopyReset: { generation: Schema.Number },
});

export const chatSpec = {
  name: 'DesignSystemBlockAiChat',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    wordMs: Schema.optional(Schema.Number),
    writeText: Schema.optional(CopyState.ClipboardWriter),
  }),
  model: Schema.Struct({
    chats: Schema.Array(ChatSchema),
    active: Schema.Number,
    draft: Schema.String,
    editing: Schema.NullOr(Schema.Struct({ turn: Schema.Number, text: Schema.String })),
    /** The reply on its way: which turn, which run, how many ticks have arrived. */
    live: Schema.NullOr(
      Schema.Struct({ turn: Schema.Number, run: Schema.Number, tick: Schema.Number }),
    ),
    run: Schema.Number,
    nextId: Schema.Number,
    modelId: Schema.String,
    /** The id of the button that has just copied, or "". */
    copied: Schema.String,
    copyGeneration: Schema.Number,
  }),
  message: ChatMessage,
} as const;

export type ChatModel = typeof chatSpec.model.Type;
type M = ChatModel;
const Message = ChatMessage;
const definition = Component.define(chatSpec);
const copyReply = BlockReplyCopy.makeReplyCopy('BlockAiChatCopy', (id) => Message.Copied({ id }));

export const findTurn = (
  m: { readonly chats: ReadonlyArray<Chat> },
  id: number,
): Turn | undefined => m.chats.flatMap((c) => c.turns).find((t) => t.id === id);

const mapTurn = (
  chats: ReadonlyArray<Chat>,
  id: number,
  f: (t: Turn) => Turn,
): ReadonlyArray<Chat> =>
  chats.map((c) =>
    c.turns.some((t) => t.id === id)
      ? { ...c, turns: c.turns.map((t) => (t.id === id ? f(t) : t)) }
      : c,
  );

/** Stop the reply on its way and keep the words that have arrived. */
const stopped = (m: M): Pick<M, 'live' | 'chats'> => {
  const { live } = m;
  if (live === null) {
    return { live: null, chats: m.chats };
  }
  const shown = Math.max(0, live.tick - BlockAiChatData.LEAD);
  return {
    live: null,
    chats: mapTurn(m.chats, live.turn, (t) => ({ ...t, shown, stopped: true })),
  };
};

/** Add a question to a chat and start its reply. */
const started = (m: M, chatIndex: number, text: string): Partial<M> => {
  const chat = m.chats[chatIndex];
  if (chat === undefined) {
    return {};
  }
  const id = m.nextId;
  const asked = chat.turns.length + m.chats.reduce((n, c) => n + c.turns.length, 0);
  const turn: Turn = {
    ...BlockAiChatData.doneTurn(id, text, BlockAiChatData.replyFor(text, asked)),
    shown: 0,
  };
  const title = chat.turns.length === 0 ? text.replace(/[?.!]+$/u, '').slice(0, 28) : chat.title;
  const chats = m.chats.map((c, i) =>
    i === chatIndex ? { ...c, title, turns: [...c.turns, turn] } : c,
  );
  const run = m.run + 1;
  return { chats, draft: '', live: { turn: id, run, tick: 0 }, run, nextId: id + 1 };
};

const fresh = {
  shown: 0,
  rating: '' as const,
  stopped: false,
  thought: false,
  sources: false,
  lit: 0,
};

type Update = Component.Update<M, typeof Message.Type, never, typeof chatSpec.props.Type>;

const edited = ($: Update) => {
  const m = $.model;
  if (m.editing === null || m.live !== null) {
    return m;
  }
  const text = m.editing.text.trim();
  const chat = m.chats[m.active];
  const at = chat?.turns.findIndex((t) => t.id === m.editing?.turn) ?? -1;
  if (text === '' || chat === undefined || at < 0) {
    return m;
  }
  // Editing a message drops everything after it and asks again.
  const chats = m.chats.map((c, i) =>
    i === m.active ? { ...c, turns: chat.turns.slice(0, at) } : c,
  );
  return $.evolve(started({ ...m, chats, editing: null }, m.active, text));
};

const state = {
  init: definition.init(() => ({
    chats: BlockAiChatData.initialChats(),
    active: 0,
    draft: '',
    editing: null,
    live: null,
    run: 0,
    nextId: 10,
    modelId: 'juniper-3',
    copied: '',
    copyGeneration: 0,
  })),
  update: definition.update({
    Typed: ($, { value }) => $.evolve({ draft: value }),
    Submitted: ($) => {
      const m = $.model;
      const text = m.draft.trim();
      return text === '' || m.live !== null ? m : $.evolve(started(m, m.active, text));
    },
    Stopped: ($) => {
      const m = $.model;
      if (m.live === null) {
        return m.editing === null ? m : $.evolve({ editing: null });
      }
      return $.evolve(stopped(m));
    },
    Tick: ($) => {
      const m = $.model;
      if (m.live === null) {
        return m;
      }
      const total =
        BlockAiChatData.LEAD + BlockAiChatData.unitsOf(findTurn(m, m.live.turn)?.reply ?? 0);
      const tick = m.live.tick + 1;
      if (tick >= total) {
        return $.evolve({
          chats: mapTurn(m.chats, m.live.turn, (t) => ({ ...t, shown: -1 })),
          live: null,
        });
      }
      return $.evolve({ live: { ...m.live, tick } });
    },
    Retried: ($, { turn }) => {
      const m = $.model;
      if (m.live !== null || findTurn(m, turn) === undefined) {
        return m;
      }
      const run = m.run + 1;
      return $.evolve({
        chats: mapTurn(m.chats, turn, (x) => ({ ...x, ...fresh })),
        live: { turn, run, tick: 0 },
        run,
      });
    },
    Rated: ($, { turn, rating }) =>
      $.evolve({
        chats: mapTurn($.model.chats, turn, (t) => ({
          ...t,
          rating: t.rating === rating ? '' : rating,
        })),
      }),
    ToggledThought: ($, { turn }) =>
      $.evolve({ chats: mapTurn($.model.chats, turn, (t) => ({ ...t, thought: !t.thought })) }),
    ToggledSources: ($, { turn }) =>
      $.evolve({
        chats: mapTurn($.model.chats, turn, (t) => ({
          ...t,
          sources: !t.sources,
          lit: t.sources ? 0 : t.lit,
        })),
      }),
    Cited: ($, { turn, n }) =>
      $.evolve({ chats: mapTurn($.model.chats, turn, (t) => ({ ...t, sources: true, lit: n })) }),
    EditStarted: ($, { turn }) => {
      const m = $.model;
      const t = findTurn(m, turn);
      return m.live !== null || t === undefined ? m : $.evolve({ editing: { turn, text: t.q } });
    },
    EditTyped: ($, { value }) =>
      $.model.editing === null
        ? $.model
        : $.evolve({ editing: { ...$.model.editing, text: value } }),
    EditCancelled: ($) => $.evolve({ editing: null }),
    EditSent: ($) => edited($),
    PickedChat: ($, { id }) => {
      const m = $.model;
      const at = m.chats.findIndex((c) => c.id === id);
      return at === -1 || at === m.active
        ? m
        : $.evolve({ ...stopped(m), active: at, editing: null, draft: '' });
    },
    NewChat: ($) => {
      const m = $.model;
      const s = stopped(m);
      return $.evolve({
        ...s,
        chats: [...s.chats, { id: `chat-${m.nextId}`, title: 'New chat', turns: [] }],
        active: s.chats.length,
        nextId: m.nextId + 1,
        editing: null,
        draft: '',
      });
    },
    PickedModel: ($, { id }) => $.evolve({ modelId: id }),
    Copy: ($, { id, value }) => $.run(copyReply.make({ id, value, writeText: $.props.writeText })),
    Copied: ($, { id }) =>
      id === '' ? $.model : $.evolve({ copied: id, copyGeneration: $.model.copyGeneration + 1 }),
    CopyReset: ($, { generation }) =>
      generation === $.model.copyGeneration ? $.evolve({ copied: '' }) : $.model,
  }),
  /** One word at a time while a reply streams: Stop or Escape ends the beats at once. */
  subscriptions: definition.subscriptions(({ model, props }) => [
    AgentKit.beatSubscription(
      'block-ai-chat-word',
      model.live !== null,
      [model.live?.run ?? 0, model.live?.tick ?? 0],
      props.wordMs ?? defaultChatWordMs,
      Message.Tick(),
    ),
    model.copied !== '' &&
      Subscription.make('block-ai-chat-copied', model.copyGeneration, (generation) =>
        Stream.fromEffect(Effect.sleep(BlockReplyCopy.COPIED_MS)).pipe(
          Stream.as(Message.CopyReset({ generation })),
        ),
      ),
  ]),
};

export const chatState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** What a view draws from the model. */
export function chatView(model: M) {
  const chat = model.chats[model.active] ?? { id: '', title: '', turns: [] };
  const live = model.live === null ? undefined : findTurn(model, model.live.turn);
  const total = live === undefined ? 0 : BlockAiChatData.LEAD + BlockAiChatData.unitsOf(live.reply);
  let status = '';
  if (live !== undefined && model.live !== null) {
    status = model.live.tick <= BlockAiChatData.LEAD ? 'Fern is thinking' : 'Fern is replying';
  }
  return { chat, busy: model.live !== null, live, total, status, replyAt: BlockAiChatData.replyAt };
}
