import * as BlockTaskBreakdownData from '@repo/design-system/ui/block-task-breakdown-data';
import type { Alt } from '@repo/design-system/ui/block-task-breakdown-data';
import { Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const TaskSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  days: Schema.Number,
  after: Schema.NullOr(Schema.String),
  owner: Schema.String,
  drafts: Schema.Number,
});
export type BreakdownTask = typeof TaskSchema.Type;

export const BlockTaskBreakdownMessage = UiSchema.TaggedEnum({
  GoalEdited: { value: Schema.String },
  Submitted: {},
  Stopped: {},
  Tick: {},
  Moved: { id: Schema.String, to: Schema.Number },
  Stepped: { id: Schema.String, delta: Schema.Number },
  EditStarted: { id: Schema.String },
  EditTyped: { value: Schema.String },
  EditCommitted: {},
  EditCancelled: {},
  Redrafted: { id: Schema.String },
  Sent: {},
});

export const blockTaskBreakdownSpec = {
  name: 'DesignSystemBlockTaskBreakdown',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    goal: Schema.String,
    phase: Schema.Literals(['idle', 'streaming', 'done']),
    tick: Schema.Number,
    tasks: Schema.Array(TaskSchema),
    redraft: Schema.NullOr(
      Schema.Struct({
        id: Schema.String,
        words: Schema.Number,
        title: Schema.String,
        days: Schema.Number,
      }),
    ),
    editing: Schema.NullOr(Schema.Struct({ id: Schema.String, draft: Schema.String })),
    sent: Schema.Number,
    sending: Schema.Boolean,
    alts: Schema.Record(
      Schema.String,
      Schema.Array(Schema.Struct({ title: Schema.String, days: Schema.Number })),
    ),
    focusSeq: Schema.Number,
    focusTarget: Schema.String,
  }),
  message: BlockTaskBreakdownMessage,
} as const;

const definition = Component.define(blockTaskBreakdownSpec);
const Message = BlockTaskBreakdownMessage;

const state = {
  init: definition.init(() => ({
    goal: BlockTaskBreakdownData.DEFAULT_GOAL,
    phase: 'idle' as const,
    tick: 0,
    tasks: [],
    redraft: null,
    editing: null,
    sent: 0,
    sending: false,
    alts: {},
    focusSeq: 0,
    focusTarget: '',
  })),
  update: definition.update({
    GoalEdited: ($, { value }) => $.evolve({ goal: value }),
    Submitted: ($) => {
      if ($.model.phase === 'streaming' || $.model.goal.trim() === '') {
        return $.model;
      }
      const plan = BlockTaskBreakdownData.planFor($.model.goal);
      const alts: globalThis.Record<string, ReadonlyArray<Alt>> = {};
      for (const t of plan) {
        alts[t.id] = t.alts;
      }
      return $.evolve({
        phase: 'streaming',
        tick: 0,
        tasks: plan.map((t) => ({
          id: t.id,
          title: t.title,
          days: t.days,
          after: t.after,
          owner: t.owner,
          drafts: 0,
        })),
        redraft: null,
        editing: null,
        sent: 0,
        sending: false,
        alts,
      });
    },
    Stopped: ($) => {
      let left = $.model.tick;
      const kept: BreakdownTask[] = [];
      for (const t of $.model.tasks) {
        const n = BlockTaskBreakdownData.wordsOf(t.title).length;
        if (left < n) {
          break;
        }
        kept.push(t);
        left -= n;
      }
      return $.evolve({
        phase: 'done',
        tasks: kept.map((t) =>
          t.after !== null && !kept.some((k) => k.id === t.after) ? { ...t, after: null } : t,
        ),
      });
    },
    Tick: ($) => {
      const m = $.model;
      if (m.phase === 'streaming') {
        const total = m.tasks.reduce(
          (sum, t) => sum + BlockTaskBreakdownData.wordsOf(t.title).length,
          0,
        );
        const tick = m.tick + 1;
        return $.evolve(tick >= total ? { tick, phase: 'done' } : { tick });
      }
      if (m.redraft !== null) {
        const words = m.redraft.words + 1;
        const { id, title, days } = m.redraft;
        if (words < BlockTaskBreakdownData.wordsOf(title).length) {
          return $.evolve({ redraft: { ...m.redraft, words } });
        }
        return $.evolve({
          redraft: null,
          tasks: m.tasks.map((t) =>
            t.id === id ? { ...t, title, days, drafts: t.drafts + 1 } : t,
          ),
        });
      }
      if (m.sending) {
        const sent = m.sent + 1;
        return $.evolve({ sent, sending: sent < m.tasks.length });
      }
      return m;
    },
    Moved: ($, { id, to }) => {
      const from = $.model.tasks.findIndex((t) => t.id === id);
      return from === -1 || from === to
        ? $.model
        : $.evolve({ tasks: BlockTaskBreakdownData.moveItem($.model.tasks, from, to) });
    },
    Stepped: ($, { id, delta }) => {
      const from = $.model.tasks.findIndex((t) => t.id === id);
      const to = from + delta;
      if (from === -1 || to < 0 || to >= $.model.tasks.length) {
        return $.model;
      }
      return $.evolve({
        tasks: BlockTaskBreakdownData.moveItem($.model.tasks, from, to),
        focusSeq: $.model.focusSeq + 1,
        focusTarget: `grip-${id}`,
      });
    },
    EditStarted: ($, { id }) => {
      const t = $.model.tasks.find((x) => x.id === id);
      return t === undefined
        ? $.model
        : $.evolve({
            editing: { id, draft: t.title },
            focusSeq: $.model.focusSeq + 1,
            focusTarget: 'edit',
          });
    },
    EditTyped: ($, { value }) =>
      $.model.editing === null
        ? $.model
        : $.evolve({ editing: { ...$.model.editing, draft: value } }),
    EditCommitted: ($) => {
      const e = $.model.editing;
      if (e === null) {
        return $.model;
      }
      const title = e.draft.trim();
      return $.evolve({
        editing: null,
        tasks:
          title === ''
            ? $.model.tasks
            : $.model.tasks.map((t) => (t.id === e.id ? { ...t, title } : t)),
        focusSeq: $.model.focusSeq + 1,
        focusTarget: `edit-${e.id}`,
      });
    },
    EditCancelled: ($) =>
      $.model.editing === null
        ? $.model
        : $.evolve({
            editing: null,
            focusSeq: $.model.focusSeq + 1,
            focusTarget: `edit-${$.model.editing.id}`,
          }),
    Redrafted: ($, { id }) => {
      const t = $.model.tasks.find((x) => x.id === id);
      const options = $.model.alts[id] ?? [];
      const next = options[t === undefined ? 0 : t.drafts % Math.max(1, options.length)];
      if (t === undefined || next === undefined || $.model.redraft !== null) {
        return $.model;
      }
      return $.evolve({
        redraft: { id, words: 0, title: next.title, days: next.days },
        editing: null,
      });
    },
    Sent: ($) =>
      $.model.sending || $.model.tasks.length === 0
        ? $.model
        : $.evolve({ sent: 0, sending: true }),
  }),
  subscriptions: definition.subscriptions(({ model }) => {
    const wordTick = model.phase === 'streaming' || model.redraft !== null;
    const sendTick = !wordTick && model.sending;
    return [
      wordTick &&
        Subscription.make('block-task-breakdown-word', true, () =>
          Stream.tick(`${BlockTaskBreakdownData.WORD_MS} millis`).pipe(Stream.as(Message.Tick())),
        ),
      sendTick &&
        Subscription.make('block-task-breakdown-send', true, () =>
          Stream.tick(`${BlockTaskBreakdownData.SEND_MS} millis`).pipe(Stream.as(Message.Tick())),
        ),
    ];
  }),
};

type Model = typeof blockTaskBreakdownSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockTaskBreakdownSpec.props.Type
>;

const blockTaskBreakdownStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** Computes streamed words, schedule metrics, and busy flags for the view. */
export function blockTaskBreakdownView(model: Model) {
  const streaming = model.phase === 'streaming';
  const redrafting = model.redraft !== null;
  const busy = streaming || redrafting || model.sending;

  const written: { readonly task: BreakdownTask; readonly words: number }[] = [];
  if (streaming) {
    let left = model.tick;
    for (const task of model.tasks) {
      if (left <= 0) {
        break;
      }
      const words = Math.min(left, BlockTaskBreakdownData.wordsOf(task.title).length);
      written.push({ task, words });
      left -= words;
    }
  } else {
    for (const task of model.tasks) {
      written.push({ task, words: BlockTaskBreakdownData.wordsOf(task.title).length });
    }
  }
  const finished = written
    .filter((w) => w.words === BlockTaskBreakdownData.wordsOf(w.task.title).length)
    .map((w) => w.task);
  const effort = model.tasks.reduce((sum, t) => sum + t.days, 0);
  const workDays = Math.ceil(
    finished.reduce((sum, t) => sum + t.days, 0) / BlockTaskBreakdownData.TEAM,
  );
  const spare = BlockTaskBreakdownData.DEADLINE_DAY - workDays;
  const scale = Math.max(workDays, BlockTaskBreakdownData.DEADLINE_DAY) * 1.1;
  const late = spare < 0;
  const sentAll = model.tasks.length > 0 && model.sent >= model.tasks.length && !model.sending;
  const hasPlan = model.tasks.length > 0 || streaming;

  return {
    streaming,
    redrafting,
    busy,
    written,
    effort,
    workDays,
    spare,
    scale,
    late,
    sentAll,
    hasPlan,
  };
}

type BlockTaskBreakdownStateUpdate = Component.Update<
  typeof blockTaskBreakdownSpec.model.Type,
  typeof blockTaskBreakdownSpec.message.Type,
  never,
  typeof blockTaskBreakdownSpec.props.Type
>;

export const blockTaskBreakdownState = {
  ...blockTaskBreakdownStateRaw,
  update: ($: BlockTaskBreakdownStateUpdate, message: typeof blockTaskBreakdownSpec.message.Type) =>
    blockTaskBreakdownStateRaw.update($, message),
};
