import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockInboxTriageData from '@repo/design-system/ui/block-inbox-triage-data';
import type { InboxFolder, InboxThread } from '@repo/design-system/ui/block-inbox-triage-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const ThreadSchema = Schema.Struct({
  id: Schema.String,
  who: Schema.String,
  hue: Schema.Literals(BlockColors.hues),
  subject: Schema.String,
  body: Schema.String,
  day: Schema.Number,
  at: Schema.Number,
  unread: Schema.Boolean,
  folder: Schema.String,
  rank: Schema.Number,
});

export const MoveSchema = Schema.Struct({
  id: Schema.String,
  thread: Schema.String,
  from: Schema.String,
  to: Schema.String,
});

export const BlockInboxTriageMessage = UiSchema.TaggedEnum({
  Selected: { id: Schema.String },
  Moved: { delta: Schema.Number, edge: Schema.String },
  Toggled: { id: Schema.String },
  Archive: { id: Schema.String },
  Snooze: { id: Schema.String },
  Undo: { id: Schema.String },
  Folder: { id: Schema.String, delta: Schema.Number },
  UnreadOnly: { on: Schema.Boolean },
});

export const blockInboxTriageSpec = {
  name: 'DesignSystemBlockInboxTriage',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    threads: Schema.Array(ThreadSchema),
    folder: Schema.String,
    unreadOnly: Schema.Boolean,
    selected: Schema.String,
    open: Schema.String,
    history: Schema.Array(MoveSchema),
    seq: Schema.Number,
    focusSeq: Schema.Number,
    focusId: Schema.String,
    toastSeq: Schema.Number,
    toastText: Schema.String,
    toastMove: Schema.String,
  }),
  message: BlockInboxTriageMessage,
} as const;

const definition = Component.define(blockInboxTriageSpec);
const Message = BlockInboxTriageMessage;

export type BlockInboxTriageModel = (typeof blockInboxTriageSpec.model)['Type'];

function moveThread(
  model: BlockInboxTriageModel,
  id: string,
  to: InboxFolder,
): BlockInboxTriageModel {
  const list = BlockInboxTriageData.visibleThreads(
    model.threads,
    model.folder,
    model.unreadOnly,
    model.open,
  );
  const target = id === '' ? (list.find((t) => t.id === model.selected) ?? list[0])?.id : id;
  const thread = model.threads.find((t) => t.id === target);
  if (thread === undefined || thread.folder === to) {
    return model;
  }
  const at = list.findIndex((t) => t.id === thread.id);
  const next = list[at + 1] ?? list[at - 1];
  const actId = String(model.seq + 1);
  return {
    ...model,
    threads: model.threads.map((t) => (t.id === thread.id ? { ...t, folder: to } : t)),
    history: [...model.history, { id: actId, thread: thread.id, from: thread.folder, to }],
    seq: model.seq + 1,
    selected: next?.id ?? '',
    open: model.open === thread.id ? '' : model.open,
    focusSeq: model.focusSeq + 1,
    focusId: next?.id ?? '',
    toastSeq: model.toastSeq + 1,
    toastText: `${to === 'archive' ? 'Archived' : 'Snoozed until Monday'}: ${thread.subject}`,
    toastMove: actId,
  };
}

const state = {
  init: definition.init(() => ({
    threads: [...BlockInboxTriageData.INBOX_THREADS],
    folder: 'inbox',
    unreadOnly: false,
    selected: 'm1',
    open: '',
    history: [],
    seq: 0,
    focusSeq: 0,
    focusId: '',
    toastSeq: 0,
    toastText: '',
    toastMove: '',
  })),
  update: definition.update({
    Selected: ($, { id }) => $.evolve({ selected: id }),
    Moved: ($, { delta, edge }) => {
      const m = $.model;
      const list = BlockInboxTriageData.visibleThreads(m.threads, m.folder, m.unreadOnly, m.open);
      if (list.length === 0) {
        return $.model;
      }
      const at = Math.max(
        0,
        list.findIndex((t) => t.id === m.selected),
      );
      let to = Math.min(list.length - 1, Math.max(0, at + delta));
      if (edge === 'first') {
        to = 0;
      } else if (edge === 'last') {
        to = list.length - 1;
      }
      const nextThread = list[to];
      if (nextThread === undefined) {
        return $.model;
      }
      return $.evolve({
        selected: nextThread.id,
        focusSeq: m.focusSeq + 1,
        focusId: nextThread.id,
      });
    },
    Toggled: ($, { id }) => {
      const opening = $.model.open !== id;
      return $.evolve({
        selected: id,
        open: opening ? id : '',
        threads: $.model.threads.map((t) =>
          t.id === id && t.unread ? { ...t, unread: false } : t,
        ),
      });
    },
    Archive: ($, { id }) => moveThread($.model, id, 'archive'),
    Snooze: ($, { id }) => moveThread($.model, id, 'snoozed'),
    Undo: ($, { id }) => {
      const m = $.model;
      const index = id === '' ? m.history.length - 1 : m.history.findIndex((x) => x.id === id);
      const act = m.history[index];
      if (act === undefined) {
        return $.model;
      }
      const thread = m.threads.find((t) => t.id === act.thread);
      if (thread === undefined || thread.folder !== act.to) {
        return $.evolve({ history: m.history.filter((x) => x.id !== act.id) });
      }
      return $.evolve({
        threads: m.threads.map((t) => (t.id === act.thread ? { ...t, folder: act.from } : t)),
        history: m.history.filter((x) => x.id !== act.id),
        folder: act.from,
        selected: act.thread,
        focusSeq: m.focusSeq + 1,
        focusId: act.thread,
        toastSeq: m.toastSeq + 1,
        toastText: `Undone: ${thread.subject}`,
        toastMove: '',
      });
    },
    Folder: ($, { id, delta }) => {
      const m = $.model;
      const at = BlockInboxTriageData.INBOX_FOLDERS.findIndex((f) => f.id === m.folder);
      const nextFolder =
        BlockInboxTriageData.INBOX_FOLDERS[
          Math.min(BlockInboxTriageData.INBOX_FOLDERS.length - 1, Math.max(0, at + delta))
        ];
      const next = id === '' ? (nextFolder?.id ?? 'inbox') : id;
      if (next === m.folder) {
        return $.model;
      }
      const first = BlockInboxTriageData.visibleThreads(m.threads, next, m.unreadOnly, '')[0];
      return $.evolve({
        folder: next,
        open: '',
        selected: first?.id ?? '',
        ...(id === '' && first !== undefined
          ? { focusSeq: m.focusSeq + 1, focusId: first.id }
          : {}),
      });
    },
    UnreadOnly: ($, { on }) => $.evolve({ unreadOnly: on, open: '' }),
  }),
};

type Update = Component.Update<
  BlockInboxTriageModel,
  typeof Message.Type,
  never,
  typeof blockInboxTriageSpec.props.Type
>;

const blockInboxTriageStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export function blockInboxTriageView(model: BlockInboxTriageModel) {
  const list: ReadonlyArray<InboxThread> = BlockInboxTriageData.visibleThreads(
    model.threads,
    model.folder,
    model.unreadOnly,
    model.open,
  );
  const active = list.find((t) => t.id === model.selected) ?? list[0];
  const inbox = model.threads.filter((t) => t.folder === 'inbox');
  const unread = inbox.filter((t) => t.unread).length;
  const count = (f: InboxFolder) => model.threads.filter((t) => t.folder === f).length;
  const folderKey: InboxFolder =
    model.folder === 'snoozed' || model.folder === 'archive' ? model.folder : 'inbox';
  const [emptyTitle, emptyText] =
    model.unreadOnly && model.folder === 'inbox' && model.threads.some((t) => t.folder === 'inbox')
      ? (['No unread messages', 'Turn off Unread only to see the rest.'] as const)
      : BlockInboxTriageData.INBOX_EMPTY[folderKey];

  return { list, active, unread, count, emptyTitle, emptyText };
}

type BlockInboxTriageStateUpdate = Component.Update<
  typeof blockInboxTriageSpec.model.Type,
  typeof blockInboxTriageSpec.message.Type,
  never,
  typeof blockInboxTriageSpec.props.Type
>;

export const blockInboxTriageState = {
  ...blockInboxTriageStateRaw,
  update: ($: BlockInboxTriageStateUpdate, message: typeof blockInboxTriageSpec.message.Type) =>
    blockInboxTriageStateRaw.update($, message),
};
