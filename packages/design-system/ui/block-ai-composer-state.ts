import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiComposerData from '@repo/design-system/ui/block-ai-composer-data';
import { defaultComposerWordMs } from '@repo/design-system/ui/block-ai-composer-options';
import * as BlockReplyCopy from '@repo/design-system/ui/block-reply-copy';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import * as CopyState from '@repo/design-system/ui/copy-state';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

const FileSchema = Schema.Struct({ name: Schema.String, size: Schema.Number });

export const ComposerMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String, caret: Schema.Number },
  Moved: { delta: Schema.Number },
  Chose: { index: Schema.Number },
  Dismissed: {},
  ToggledWeb: {},
  ToggledThinking: {},
  PickedModel: { id: Schema.String },
  PickedEffort: { id: Schema.String },
  Attached: { files: Schema.Array(FileSchema) },
  Removed: { name: Schema.String },
  ToggledMic: {},
  Suggested: { text: Schema.String },
  Submitted: {},
  Stopped: {},
  Tick: {},
  Reset: {},
  Copy: { id: Schema.String, value: Schema.String },
  Copied: { id: Schema.String },
  CopyReset: { generation: Schema.Number },
});

export const composerSpec = {
  name: 'DesignSystemBlockAiComposer',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    wordMs: Schema.optional(Schema.Number),
    writeText: Schema.optional(CopyState.ClipboardWriter),
  }),
  model: Schema.Struct({
    draft: Schema.String,
    caret: Schema.Number,
    pick: Schema.Number,
    dismissed: Schema.Boolean,
    web: Schema.Boolean,
    thinking: Schema.Boolean,
    modelId: Schema.String,
    effort: Schema.String,
    files: Schema.Array(FileSchema),
    listening: Schema.Boolean,
    /** The request that was sent, or "". */
    sent: Schema.String,
    /** Replies: idle (nothing sent), live (streaming), done, stopped. */
    phase: Schema.Literals(['idle', 'live', 'done', 'stopped']),
    tick: Schema.Number,
    run: Schema.Number,
    /** Units on screen once stopped. */
    shown: Schema.Number,
    copied: Schema.String,
    copyGeneration: Schema.Number,
  }),
  message: ComposerMessage,
} as const;

export type ComposerModel = typeof composerSpec.model.Type;
const Message = ComposerMessage;
const definition = Component.define(composerSpec);
const copyReply = BlockReplyCopy.makeReplyCopy('BlockAiComposerCopy', (id) =>
  Message.Copied({ id }),
);

const state = {
  init: definition.init(() => ({
    draft: '',
    caret: 0,
    pick: 0,
    dismissed: false,
    web: false,
    thinking: true,
    modelId: 'juniper-3',
    effort: 'medium',
    files: [],
    listening: false,
    sent: '',
    phase: 'idle' as const,
    tick: 0,
    run: 0,
    shown: 0,
    copied: '',
    copyGeneration: 0,
  })),
  update: definition.update({
    Typed: ($, { value, caret }) => {
      const same = $.model.draft === value;
      return $.evolve({
        draft: value,
        caret,
        pick: same ? $.model.pick : 0,
        dismissed: same ? $.model.dismissed : false,
      });
    },
    Moved: ($, { delta }) => {
      const items = BlockAiComposerData.itemsFor(
        BlockAiComposerData.tokenAt($.model.draft, $.model.caret),
      );
      if (items.length === 0) {
        return $.model;
      }
      return $.evolve({
        pick: ((($.model.pick + delta) % items.length) + items.length) % items.length,
      });
    },
    Chose: ($, { index }) => {
      const m = $.model;
      const token = BlockAiComposerData.tokenAt(m.draft, m.caret);
      const item = BlockAiComposerData.itemsFor(token)[index];
      if (token === null || item === undefined) {
        return m;
      }
      const inserted = `${token.kind === 'mention' ? '@' : ''}${item.value} `;
      const draft = m.draft.slice(0, token.start) + inserted + m.draft.slice(m.caret);
      return $.evolve({ draft, caret: token.start + inserted.length, pick: 0, dismissed: false });
    },
    Dismissed: ($) => $.evolve({ dismissed: true }),
    ToggledWeb: ($) => $.evolve({ web: !$.model.web }),
    ToggledThinking: ($) => $.evolve({ thinking: !$.model.thinking }),
    PickedModel: ($, { id }) => $.evolve({ modelId: id }),
    PickedEffort: ($, { id }) => $.evolve({ effort: id }),
    Attached: ($, { files }) => {
      const have = new Set($.model.files.map((f) => f.name));
      return $.evolve({ files: [...$.model.files, ...files.filter((f) => !have.has(f.name))] });
    },
    Removed: ($, { name }) => $.evolve({ files: $.model.files.filter((f) => f.name !== name) }),
    ToggledMic: ($) => {
      const m = $.model;
      if (!m.listening) {
        return $.evolve({ listening: true });
      }
      // Sample dictation: there is no speech engine here, so stopping hands back one fixed phrase.
      const draft =
        m.draft === ''
          ? BlockAiComposerData.DICTATED
          : `${m.draft.trimEnd()} ${BlockAiComposerData.DICTATED}`;
      return $.evolve({ listening: false, draft, caret: draft.length });
    },
    Suggested: ($, { text }) => $.evolve({ draft: text, caret: text.length, dismissed: true }),
    Submitted: ($) => {
      const m = $.model;
      const text = m.draft.trim();
      if (text === '' || m.phase === 'live') {
        return m;
      }
      return $.evolve({
        sent: text,
        draft: '',
        caret: 0,
        phase: 'live' as const,
        tick: 0,
        run: m.run + 1,
        files: [],
        listening: false,
        copied: '',
      });
    },
    Stopped: ($) => {
      const m = $.model;
      if (m.phase !== 'live') {
        return m;
      }
      return $.evolve({
        phase: 'stopped' as const,
        shown: Math.max(0, m.tick - BlockAiComposerData.leadFor(m.effort, m.thinking)),
      });
    },
    Tick: ($) => {
      const m = $.model;
      if (m.phase !== 'live') {
        return m;
      }
      const total =
        BlockAiComposerData.leadFor(m.effort, m.thinking) +
        BlockReplyData.totalUnits(BlockAiComposerData.replyFor(m.sent));
      const tick = m.tick + 1;
      return tick >= total ? $.evolve({ phase: 'done' as const, tick: total }) : $.evolve({ tick });
    },
    Reset: ($) => $.evolve({ sent: '', phase: 'idle' as const, tick: 0, shown: 0, copied: '' }),
    Copy: ($, { id, value }) => $.run(copyReply.make({ id, value, writeText: $.props.writeText })),
    Copied: ($, { id }) =>
      id === '' ? $.model : $.evolve({ copied: id, copyGeneration: $.model.copyGeneration + 1 }),
    CopyReset: ($, { generation }) =>
      generation === $.model.copyGeneration ? $.evolve({ copied: '' }) : $.model,
  }),
  /** One word at a time while a reply streams: Stop or Escape ends the beats at once. */
  subscriptions: definition.subscriptions(({ model, props }) => [
    AgentKit.beatSubscription(
      'block-ai-composer-word',
      model.phase === 'live',
      [model.run, model.tick],
      props.wordMs ?? defaultComposerWordMs,
      Message.Tick(),
    ),
    model.copied !== '' &&
      Subscription.make('block-ai-composer-copied', model.copyGeneration, (generation) =>
        Stream.fromEffect(Effect.sleep(BlockReplyCopy.COPIED_MS)).pipe(
          Stream.as(Message.CopyReset({ generation })),
        ),
      ),
  ]),
};

type Update = Component.Update<
  ComposerModel,
  typeof Message.Type,
  never,
  typeof composerSpec.props.Type
>;

export const composerState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** What a view draws from the model. */
export function composerView(model: ComposerModel) {
  const busy = model.phase === 'live';
  const token = model.dismissed ? null : BlockAiComposerData.tokenAt(model.draft, model.caret);
  const items = BlockAiComposerData.itemsFor(token);
  const lead = BlockAiComposerData.leadFor(model.effort, model.thinking);
  const blocks = BlockAiComposerData.replyFor(model.sent);
  const units = BlockReplyData.totalUnits(blocks);
  let count = units;
  if (model.phase === 'live') {
    count = Math.max(0, model.tick - lead);
  } else if (model.phase === 'stopped') {
    count = model.shown;
  }
  const thinking = busy && model.tick <= lead;
  let status = '';
  if (model.listening) {
    status = 'Listening';
  } else if (thinking) {
    status = 'Fern is thinking';
  } else if (busy) {
    status = 'Fern is replying';
  } else if (model.phase === 'done') {
    status = 'Reply finished';
  }
  return { busy, token, items, menuOpen: items.length > 0, blocks, count, thinking, status };
}
