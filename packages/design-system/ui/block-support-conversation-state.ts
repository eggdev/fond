import * as BlockSupportConversationData from '@repo/design-system/ui/block-support-conversation-data';
import type { ConvMessage } from '@repo/design-system/ui/block-support-conversation-data';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const REPLY_MS = 2200;

const MsgSchema = Schema.Struct({
  id: Schema.String,
  from: Schema.Literals(['me', 'agent', 'note']),
  text: Schema.String,
  at: Schema.Number,
  image: Schema.String,
  action: Schema.String,
});

export const BlockSupportConversationMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Sent: {},
  Quick: { text: Schema.String },
  Replied: { token: Schema.Number },
  Resolved: {},
  PickedFile: { name: Schema.String, size: Schema.Number, url: Schema.String },
  RejectedFile: { reason: Schema.String },
  RemovedFile: {},
  OpenedSessions: {},
});

export const blockSupportConversationSpec = {
  name: 'DesignSystemBlockSupportConversation',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    messages: Schema.Array(MsgSchema),
    draft: Schema.String,
    quick: Schema.Array(Schema.String),
    resolved: Schema.Boolean,
    typing: Schema.Boolean,
    seen: Schema.Boolean,
    reply: Schema.String,
    clock: Schema.Number,
    nextId: Schema.Number,
    url: Schema.String,
    fileName: Schema.String,
    fileSize: Schema.Number,
    error: Schema.String,
  }),
  message: BlockSupportConversationMessage,
} as const;

const definition = Component.define(blockSupportConversationSpec);
const Message = BlockSupportConversationMessage;

type Model = typeof blockSupportConversationSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockSupportConversationSpec.props.Type
>;

function sendMessage($: Update, text: string, quick = '') {
  const m = $.model;
  if (m.resolved || (text === '' && m.url === '')) {
    return m;
  }
  const mine: ConvMessage = {
    id: `m${m.nextId}`,
    from: 'me',
    text,
    at: m.clock,
    image: m.url,
    action: '',
  };
  return $.evolve({
    messages: [...m.messages, mine],
    draft: quick === '' ? '' : m.draft,
    quick: m.quick.filter((q) => q !== quick),
    typing: true,
    seen: true,
    reply: quick,
    clock: m.clock + 1,
    nextId: m.nextId + 1,
    url: '',
    fileName: '',
    fileSize: 0,
    error: '',
  });
}

const state = {
  init: definition.init(() => ({
    messages: [...BlockSupportConversationData.START],
    draft: '',
    quick: [...BlockSupportConversationData.QUICK],
    resolved: false,
    typing: false,
    seen: true,
    reply: '',
    clock: 9 * 60 + 20,
    nextId: 1,
    url: '',
    fileName: '',
    fileSize: 0,
    error: '',
  })),
  update: definition.update({
    Typed: ($, { value }) => $.evolve({ draft: value, error: '' }),
    Sent: ($) => sendMessage($, $.model.draft.trim()),
    Quick: ($, { text }) => ($.model.resolved ? $.model : sendMessage($, text, text)),
    Replied: ($, { token }) => {
      const m = $.model;
      if (!m.typing || token !== m.nextId) {
        return m;
      }
      const reply: ConvMessage = {
        id: `r${m.nextId}`,
        from: 'agent',
        text:
          BlockSupportConversationData.REPLIES[m.reply] ??
          BlockSupportConversationData.FALLBACK_REPLY,
        at: m.clock,
        image: '',
        action: '',
      };
      return $.evolve({
        messages: [...m.messages, reply],
        typing: false,
        clock: m.clock + 1,
        nextId: m.nextId + 1,
        reply: '',
      });
    },
    Resolved: ($) => {
      const m = $.model;
      if (m.resolved) {
        return $.evolve({
          resolved: false,
          typing: false,
          messages: m.messages.filter((x) => x.from !== 'note'),
        });
      }
      const note: ConvMessage = {
        id: `n${m.nextId}`,
        from: 'note',
        text: 'You marked this resolved',
        at: m.clock,
        image: '',
        action: '',
      };
      return $.evolve({
        resolved: true,
        typing: false,
        messages: [...m.messages, note],
        nextId: m.nextId + 1,
      });
    },
    PickedFile: ($, { name, size, url }) =>
      $.evolve({ url, fileName: name, fileSize: size, error: '' }),
    RejectedFile: ($, { reason }) => $.evolve({ error: reason }),
    RemovedFile: ($) => $.evolve({ url: '', fileName: '', fileSize: 0 }),
    OpenedSessions: ($) => {
      const m = $.model;
      const note: ConvMessage = {
        id: `n${m.nextId}`,
        from: 'note',
        text: 'Opened Tuesday sessions',
        at: m.clock,
        image: '',
        action: '',
      };
      return $.evolve({ messages: [...m.messages, note], nextId: m.nextId + 1 });
    },
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.typing &&
      Subscription.make('block-support-conversation-reply', model.nextId, (token) =>
        Stream.fromEffect(Effect.sleep(`${REPLY_MS} millis`)).pipe(
          Stream.as(Message.Replied({ token })),
        ),
      ),
  ]),
};

const blockSupportConversationStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export function blockSupportConversationView(model: Model) {
  const lastMine = model.messages.toReversed().find((m) => m.from === 'me');
  const canSend = !model.resolved && (model.draft.trim() !== '' || model.url !== '');
  const keep = model.messages
    .filter((m) => m.image !== '')
    .map((m) => m.image)
    .join('\n');
  return { lastMine, canSend, keep };
}

type BlockSupportConversationStateUpdate = Component.Update<
  typeof blockSupportConversationSpec.model.Type,
  typeof blockSupportConversationSpec.message.Type,
  never,
  typeof blockSupportConversationSpec.props.Type
>;

export const blockSupportConversationState = {
  ...blockSupportConversationStateRaw,
  update: (
    $: BlockSupportConversationStateUpdate,
    message: typeof blockSupportConversationSpec.message.Type,
  ) => blockSupportConversationStateRaw.update($, message),
};
