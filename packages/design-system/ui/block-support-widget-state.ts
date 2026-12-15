import * as BlockSupportWidgetData from '@repo/design-system/ui/block-support-widget-data';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const REPLY_MS = 2000;

const ChatItem = Schema.Struct({
  id: Schema.String,
  from: Schema.String,
  text: Schema.String,
});

export const BlockSupportWidgetMessage = UiSchema.TaggedEnum({
  Toggled: {},
  Closed: {},
  Typed: { value: Schema.String },
  Cleared: {},
  Opened: { id: Schema.String },
  Back: {},
  Helpful: { value: Schema.String },
  OpenedChat: {},
  ChatTyped: { value: Schema.String },
  ChatSent: {},
  ChatReplied: { token: Schema.Number },
  Picked: { delta: Schema.Number },
});

export const blockSupportWidgetSpec = {
  name: 'DesignSystemBlockSupportWidget',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    open: Schema.Boolean,
    view: Schema.Literals(['home', 'article', 'chat']),
    query: Schema.String,
    pick: Schema.Number,
    article: Schema.String,
    helpful: Schema.String,
    chat: Schema.Array(ChatItem),
    draft: Schema.String,
    typing: Schema.Boolean,
    replies: Schema.Number,
    unread: Schema.Number,
    focusSeq: Schema.Number,
    focusTarget: Schema.String,
  }),
  message: BlockSupportWidgetMessage,
} as const;

const definition = Component.define(blockSupportWidgetSpec);
const Message = BlockSupportWidgetMessage;

const nextFocusTarget = (view: 'home' | 'article' | 'chat') => {
  if (view === 'home') {
    return 'search';
  }
  return view === 'chat' ? 'chat' : 'back';
};

const state = {
  init: definition.init(() => ({
    open: false,
    view: 'home' as const,
    query: '',
    pick: -1,
    article: '',
    helpful: '',
    chat: [...BlockSupportWidgetData.CHAT_START],
    draft: '',
    typing: false,
    replies: 0,
    unread: 1,
    focusSeq: 0,
    focusTarget: '',
  })),
  update: definition.update({
    Toggled: ($) =>
      $.model.open
        ? $.evolve({ open: false, focusSeq: $.model.focusSeq + 1, focusTarget: 'launcher' })
        : $.evolve({
            open: true,
            focusSeq: $.model.focusSeq + 1,
            focusTarget: nextFocusTarget($.model.view),
          }),
    Closed: ($) =>
      $.model.open
        ? $.evolve({ open: false, focusSeq: $.model.focusSeq + 1, focusTarget: 'launcher' })
        : $.model,
    Typed: ($, { value }) => $.evolve({ query: value, pick: -1 }),
    Cleared: ($) =>
      $.evolve({ query: '', pick: -1, focusSeq: $.model.focusSeq + 1, focusTarget: 'search' }),
    Picked: ($, { delta }) => {
      const hits = BlockSupportWidgetData.searchArticles(
        BlockSupportWidgetData.EXPORT_ARTICLES,
        $.model.query,
      ).length;
      if (hits === 0) {
        return $.model;
      }
      return $.evolve({ pick: Math.min(hits - 1, Math.max(0, $.model.pick + delta)) });
    },
    Opened: ($, { id }) =>
      $.evolve({
        view: 'article',
        article: id,
        helpful: '',
        focusSeq: $.model.focusSeq + 1,
        focusTarget: 'back',
      }),
    Back: ($) =>
      $.evolve({
        view: 'home',
        article: '',
        focusSeq: $.model.focusSeq + 1,
        focusTarget: 'search',
      }),
    Helpful: ($, { value }) => $.evolve({ helpful: value }),
    OpenedChat: ($) =>
      $.evolve({
        view: 'chat',
        unread: 0,
        focusSeq: $.model.focusSeq + 1,
        focusTarget: 'chat',
      }),
    ChatTyped: ($, { value }) => $.evolve({ draft: value }),
    ChatSent: ($) => {
      const text = $.model.draft.trim();
      if (text === '') {
        return $.model;
      }
      return $.evolve({
        chat: [...$.model.chat, { id: `u${$.model.chat.length}`, from: 'me', text }],
        draft: '',
        typing: true,
      });
    },
    ChatReplied: ($, { token }) => {
      if (!$.model.typing || token !== $.model.chat.length) {
        return $.model;
      }
      const replyIndex = Math.min($.model.replies, BlockSupportWidgetData.CHAT_REPLIES.length - 1);
      const text =
        BlockSupportWidgetData.CHAT_REPLIES[replyIndex] ??
        BlockSupportWidgetData.CHAT_REPLIES[0] ??
        '';
      return $.evolve({
        chat: [...$.model.chat, { id: `a${$.model.chat.length}`, from: 'agent', text }],
        typing: false,
        replies: $.model.replies + 1,
      });
    },
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.typing &&
      Subscription.make('block-support-widget-reply', model.chat.length, (token) =>
        Stream.fromEffect(Effect.sleep(`${REPLY_MS} millis`)).pipe(
          Stream.as(Message.ChatReplied({ token })),
        ),
      ),
  ]),
};

type Model = typeof blockSupportWidgetSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockSupportWidgetSpec.props.Type
>;

const blockSupportWidgetStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export function blockSupportWidgetView(model: Model) {
  const searching = model.query.trim() !== '';
  const hits = searching
    ? BlockSupportWidgetData.searchArticles(BlockSupportWidgetData.EXPORT_ARTICLES, model.query)
    : BlockSupportWidgetData.EXPORT_ARTICLES;
  const article = BlockSupportWidgetData.EXPORT_ARTICLES.find((a) => a.id === model.article);
  return { searching, hits, article };
}

type BlockSupportWidgetStateUpdate = Component.Update<
  typeof blockSupportWidgetSpec.model.Type,
  typeof blockSupportWidgetSpec.message.Type,
  never,
  typeof blockSupportWidgetSpec.props.Type
>;

export const blockSupportWidgetState = {
  ...blockSupportWidgetStateRaw,
  update: ($: BlockSupportWidgetStateUpdate, message: typeof blockSupportWidgetSpec.message.Type) =>
    blockSupportWidgetStateRaw.update($, message),
};
