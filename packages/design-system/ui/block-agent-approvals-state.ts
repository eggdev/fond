import * as BlockAgentApprovalsData from '@repo/design-system/ui/block-agent-approvals-data';
import type { Answer, Request } from '@repo/design-system/ui/block-agent-approvals-data';
import { defaultApprovalsBeatMs } from '@repo/design-system/ui/block-agent-approvals-options';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const BlockAgentApprovalsMessage = UiSchema.TaggedEnum({
  Beat: {},
  Select: { id: Schema.String },
  Step: { delta: Schema.Number },
  Answer: { decision: Schema.String },
  Always: { scope: Schema.String },
  Undo: { id: Schema.String },
  Edit: { key: Schema.String, value: Schema.String },
  Typed: { value: Schema.String },
  Commit: {},
  Cancel: {},
  Rules: {},
  RemoveRule: { id: Schema.Number },
});

const AnswerRow = Schema.Struct({
  id: Schema.String,
  decision: Schema.Literals(['approved', 'denied']),
  left: Schema.Number,
});
const RuleRow = Schema.Struct({ id: Schema.Number, tool: Schema.String, scope: Schema.String });

export const blockAgentApprovalsSpec = {
  name: 'DesignSystemBlockAgentApprovals',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    beatMs: Schema.optional(Schema.Number),
  }),
  model: Schema.Struct({
    order: Schema.Array(Schema.String),
    selected: Schema.String,
    answered: Schema.Array(AnswerRow),
    edits: Schema.Record(Schema.String, Schema.String),
    editing: Schema.String,
    draft: Schema.String,
    rules: Schema.Array(RuleRow),
    rulesOpen: Schema.Boolean,
    nextRule: Schema.Number,
    note: Schema.String,
    /** Counts moves of the selection, so focus follows to the request in front. */
    seq: Schema.Number,
  }),
  message: BlockAgentApprovalsMessage,
} as const;

type Model = typeof blockAgentApprovalsSpec.model.Type;

const definition = Component.define(blockAgentApprovalsSpec);
const Message = BlockAgentApprovalsMessage;

const waiting = (n: number) => `${n} waiting.`;

/** The model after the request in front is answered: it leaves the queue and the next one steps up. */
const answeredNow = (m: Model, decision: Answer['decision']) => {
  const id = m.selected;
  const at = m.order.indexOf(id);
  const order = m.order.filter((x) => x !== id);
  return {
    order,
    selected: order.length === 0 ? '' : (order[Math.min(at, order.length - 1)] ?? ''),
    answered: [{ id, decision, left: BlockAgentApprovalsData.SETTLE_BEATS }, ...m.answered],
    editing: '',
    seq: m.seq + 1,
  };
};

const state = {
  init: definition.init(() => ({
    order: BlockAgentApprovalsData.REQUESTS.map((r) => r.id),
    selected: 'r1',
    answered: [],
    edits: {},
    editing: '',
    draft: '',
    rules: [
      { id: 1, tool: 'diary.read', scope: 'every agent' },
      { id: 2, tool: 'records.search', scope: 'Diary agent' },
    ],
    rulesOpen: false,
    nextRule: 3,
    note: '',
    seq: 0,
  })),
  update: definition.update({
    Beat: ($) =>
      $.evolve({
        answered: $.model.answered.map((a) => (a.left > 0 ? { ...a, left: a.left - 1 } : a)),
      }),
    Select: ($, { id }) =>
      $.model.order.includes(id)
        ? $.evolve({ selected: id, editing: '', seq: $.model.seq + 1 })
        : $.model,
    Step: ($, { delta }) => {
      const { order, selected, seq } = $.model;
      if (order.length === 0) {
        return $.model;
      }
      const next =
        order[BlockAgentApprovalsData.stepIndex(order.indexOf(selected), delta, order.length)] ??
        selected;
      return $.evolve({ selected: next, editing: '', seq: seq + 1 });
    },
    Answer: ($, { decision }) => {
      const m = $.model;
      if (!m.order.includes(m.selected)) {
        return m;
      }
      const d = decision === 'approved' ? 'approved' : 'denied';
      const next = answeredNow(m, d);
      return $.evolve({
        ...next,
        note: `${d === 'approved' ? 'Approved' : 'Denied'}: ${BlockAgentApprovalsData.requestById(m.selected).title}. ${waiting(next.order.length)} Press Undo to take it back.`,
      });
    },
    Always: ($, { scope }) => {
      const m = $.model;
      if (!m.order.includes(m.selected)) {
        return m;
      }
      const req = BlockAgentApprovalsData.requestById(m.selected);
      const ruleScope = scope === 'agent' ? req.agent : 'every agent';
      const known = m.rules.some((r) => r.tool === req.tool && r.scope === ruleScope);
      return $.evolve({
        ...answeredNow(m, 'approved'),
        rules: known ? m.rules : [...m.rules, { id: m.nextRule, tool: req.tool, scope: ruleScope }],
        nextRule: known ? m.nextRule : m.nextRule + 1,
        rulesOpen: true,
        note: `Approved: ${req.title}. ${req.tool} now runs without asking for ${ruleScope}.`,
      });
    },
    Undo: ($, { id }) => {
      const m = $.model;
      if (!m.answered.some((a) => a.id === id)) {
        return m;
      }
      return $.evolve({
        answered: m.answered.filter((a) => a.id !== id),
        order: BlockAgentApprovalsData.REQUESTS.map((r) => r.id).filter(
          (x) => x === id || m.order.includes(x),
        ),
        selected: id,
        seq: m.seq + 1,
        note: `Undone: ${BlockAgentApprovalsData.requestById(id).title}. It is back in the queue.`,
      });
    },
    Edit: ($, { key, value }) => $.evolve({ editing: key, draft: value }),
    Typed: ($, { value }) => $.evolve({ draft: value }),
    Commit: ($) => {
      const m = $.model;
      const value = m.draft.trim();
      if (m.editing === '') {
        return m;
      }
      return $.evolve({
        edits: value === '' ? m.edits : { ...m.edits, [m.editing]: value },
        editing: '',
      });
    },
    Cancel: ($) => ($.model.editing === '' ? $.model : $.evolve({ editing: '' })),
    Rules: ($) => $.evolve({ rulesOpen: !$.model.rulesOpen }),
    RemoveRule: ($, { id }) =>
      $.evolve({
        rules: $.model.rules.filter((r) => r.id !== id),
        note: 'Rule removed. It asks again next time.',
      }),
  }),
  /** One beat at a time while any answer is in flight: the beats stop as soon as every answer has settled. */
  subscriptions: definition.subscriptions(({ model, props }) => [
    model.answered.some((a) => a.left > 0) &&
      Subscription.make(
        'block-agent-approvals-beat',
        model.answered.map((a) => a.left).join(','),
        () =>
          Stream.fromEffect(Effect.sleep(`${props.beatMs ?? defaultApprovalsBeatMs} millis`)).pipe(
            Stream.as(Message.Beat()),
          ),
      ),
  ]),
};

type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockAgentApprovalsSpec.props.Type
>;
const blockAgentApprovalsStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

const keyMessages: Readonly<globalThis.Record<string, typeof Message.Type>> = {
  j: Message.Step({ delta: 1 }),
  k: Message.Step({ delta: -1 }),
  a: Message.Answer({ decision: 'approved' }),
  d: Message.Answer({ decision: 'denied' }),
};

/** The message of a key: J and K step through the queue, A approves and D denies. Typing in a field or a held modifier is left alone. */
export const approvalsKeyMessage = (key: string, answerable: boolean, held: boolean) => {
  const message = keyMessages[key.toLowerCase()];
  return held || (message?._tag === 'Answer' && !answerable) ? undefined : message;
};

/** What a view draws from the model. */
export function blockAgentApprovalsView(model: Model) {
  const current: Request | undefined = model.order.includes(model.selected)
    ? BlockAgentApprovalsData.requestById(model.selected)
    : undefined;
  const others = model.order
    .filter((id) => id !== model.selected)
    .map(BlockAgentApprovalsData.requestById);
  const busy = model.answered.some((a) => a.left > 0);
  const editedValue = (r: Request, label: string, fallback: string) =>
    model.edits[`${r.id}:${label}`] ?? fallback;
  return { current, others, busy, editedValue };
}

type BlockAgentApprovalsStateUpdate = Component.Update<
  typeof blockAgentApprovalsSpec.model.Type,
  typeof blockAgentApprovalsSpec.message.Type,
  never,
  typeof blockAgentApprovalsSpec.props.Type
>;

export const blockAgentApprovalsState = {
  ...blockAgentApprovalsStateRaw,
  update: (
    $: BlockAgentApprovalsStateUpdate,
    message: typeof blockAgentApprovalsSpec.message.Type,
  ) => blockAgentApprovalsStateRaw.update($, message),
};
