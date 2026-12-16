import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiSidePanelData from '@repo/design-system/ui/block-ai-side-panel-data';
import { defaultPanelWordMs } from '@repo/design-system/ui/block-ai-side-panel-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const Turn = Schema.Struct({
  id: Schema.Number,
  question: Schema.String,
  quote: Schema.String,
  reply: Schema.String,
  /** Paragraph the edit is for, or -1. */
  edit: Schema.Number,
  before: Schema.String,
  after: Schema.String,
  state: Schema.Literals(['pending', 'applied', 'dismissed']),
  /** Words of the reply on screen when it was stopped, or -1 for all of them. */
  shown: Schema.Number,
});
export type PanelTurn = typeof Turn.Type;

export const PanelMessage = UiSchema.TaggedEnum({
  Selected: { text: Schema.String },
  AskSelection: {},
  ClearContext: {},
  Typed: { value: Schema.String },
  Submitted: {},
  Suggested: { text: Schema.String },
  Stopped: {},
  Beat: {},
  Applied: { id: Schema.Number },
  Dismissed: { id: Schema.Number },
  Undone: { id: Schema.Number },
  PanelToggled: { open: Schema.Boolean },
});

export const panelSpec = {
  name: 'DesignSystemBlockAiSidePanel',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    wordMs: Schema.optional(Schema.Number),
    reducedMotion: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({
    paras: Schema.Array(Schema.String),
    turns: Schema.Array(Turn),
    nextId: Schema.Number,
    open: Schema.Boolean,
    draft: Schema.String,
    selected: Schema.String,
    context: Schema.String,
    asked: Schema.String,
    live: Schema.Boolean,
    tick: Schema.Number,
    run: Schema.Number,
    /** Counts requests to put focus in the composer. */
    focusN: Schema.Number,
    /** The paragraph last changed, to light it. */
    lit: Schema.Number,
  }),
  message: PanelMessage,
} as const;

export type PanelModel = typeof panelSpec.model.Type;
const definition = Component.define(panelSpec);
const Message = PanelMessage;
type Update = Component.Update<PanelModel, typeof Message.Type, never, typeof panelSpec.props.Type>;

const lastOf = (m: PanelModel) => m.turns.at(-1);

/** Starts a reply to `text`, about the selected passage if one is set. */
const isSuggestion = (text: string): boolean =>
  BlockAiSidePanelData.SUGGESTIONS.some((s) => s === text);

function startTurn($: Update, text: string) {
  const m = $.model;
  const quote = m.context;
  const { reply, edit } = BlockAiSidePanelData.plan(text, quote, m.paras);
  const instant = $.props.reducedMotion === true;
  return $.evolve({
    turns: [
      ...m.turns,
      {
        id: m.nextId,
        question: text,
        quote,
        reply,
        edit,
        before: edit >= 0 ? (m.paras[edit] ?? '') : '',
        after: edit >= 0 ? (BlockAiSidePanelData.REWRITES[edit] ?? '') : '',
        state: 'pending' as const,
        shown: -1,
      },
    ],
    nextId: m.nextId + 1,
    draft: '',
    asked: isSuggestion(text) ? text : '',
    live: !instant,
    tick: instant ? BlockAiSidePanelData.LEAD + BlockAiSidePanelData.replyWords(reply).length : 0,
    run: m.run + 1,
    context: '',
  });
}

const setTurn = (m: PanelModel, id: number, change: Partial<PanelTurn>) =>
  m.turns.map((t) => (t.id === id ? { ...t, ...change } : t));

const noTurns: ReadonlyArray<PanelTurn> = [];

const state = {
  init: definition.init(() => ({
    paras: BlockAiSidePanelData.PARAGRAPHS,
    turns: noTurns,
    nextId: 1,
    open: true,
    draft: '',
    selected: '',
    context: '',
    asked: '',
    live: false,
    tick: 0,
    run: 0,
    focusN: 0,
    lit: -1,
  })),
  update: definition.update({
    Selected: ($, { text }) => ($.model.selected === text ? $.model : $.evolve({ selected: text })),
    AskSelection: ($) => {
      const m = $.model;
      return m.selected === ''
        ? m
        : $.evolve({ context: m.selected, open: true, focusN: m.focusN + 1 });
    },
    ClearContext: ($) => $.evolve({ context: '' }),
    Typed: ($, { value }) => $.evolve({ draft: value }),
    Submitted: ($) => {
      const text = $.model.draft.trim();
      return text === '' || $.model.live ? $.model : startTurn($, text);
    },
    Suggested: ($, { text }) => ($.model.live ? $.model : startTurn($, text)),
    Stopped: ($) => {
      const m = $.model;
      const last = lastOf(m);
      if (!m.live || last === undefined) {
        return m;
      }
      return $.evolve({
        live: false,
        turns: setTurn(m, last.id, {
          shown: Math.max(0, m.tick - BlockAiSidePanelData.LEAD),
          edit: -1,
        }),
      });
    },
    Beat: ($) => {
      const m = $.model;
      const last = lastOf(m);
      if (!m.live || last === undefined) {
        return m;
      }
      const total = BlockAiSidePanelData.LEAD + BlockAiSidePanelData.replyWords(last.reply).length;
      return m.tick + 1 >= total
        ? $.evolve({ live: false, tick: total })
        : $.evolve({ tick: m.tick + 1 });
    },
    Applied: ($, { id }) => {
      const m = $.model;
      const turn = m.turns.find((t) => t.id === id);
      if (turn === undefined || turn.state !== 'pending') {
        return m;
      }
      return $.evolve({
        paras: m.paras.map((p, i) => (i === turn.edit ? turn.after : p)),
        turns: setTurn(m, id, { state: 'applied' }),
        lit: turn.edit,
        selected: '',
        context: '',
      });
    },
    Dismissed: ($, { id }) =>
      $.evolve({
        turns: $.model.turns.map((t) =>
          t.id === id && t.state === 'pending' ? { ...t, state: 'dismissed' as const } : t,
        ),
      }),
    Undone: ($, { id }) => {
      const m = $.model;
      const turn = m.turns.find((t) => t.id === id);
      if (turn === undefined || turn.state !== 'applied') {
        return m;
      }
      return $.evolve({
        paras: m.paras.map((p, i) => (i === turn.edit ? turn.before : p)),
        turns: setTurn(m, id, { state: 'pending' }),
        lit: turn.edit,
      });
    },
    PanelToggled: ($, { open }) => $.evolve({ open }),
  }),
  /** The reply's clock: one beat at a time while it streams, restarted at each beat. */
  subscriptions: definition.subscriptions(({ model, props }) => [
    AgentKit.beatSubscription(
      'block-ai-side-panel-beat',
      model.live,
      [model.tick, model.run],
      props.wordMs ?? defaultPanelWordMs,
      Message.Beat(),
    ),
  ]),
};

export const panelState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** What a key in the question box asks for: send on Enter, stop on Escape while a reply streams. */
export function panelKey(
  e: { readonly key: string; readonly shift: boolean; readonly composing: boolean },
  live: boolean,
) {
  if (e.key === 'Enter' && !e.shift && !e.composing) {
    return Message.Submitted();
  }
  return e.key === 'Escape' && live && !e.composing ? Message.Stopped() : undefined;
}

/** What a view draws from the model. */
export function panelView(model: PanelModel) {
  const last = lastOf(model);
  const thinking = model.live && model.tick <= BlockAiSidePanelData.LEAD;
  /** How many words of a turn's reply are on screen. */
  const shownWords = (t: PanelTurn) => {
    const all = BlockAiSidePanelData.replyWords(t.reply).length;
    if (t === last && model.live) {
      return Math.max(0, Math.min(all, model.tick - BlockAiSidePanelData.LEAD));
    }
    return t.shown < 0 ? all : Math.min(all, t.shown);
  };
  /** Changes whenever the log grows, so the view scrolls to the end. */
  const stick = model.turns.reduce(
    (n, t) => n + (t === last && model.live ? model.tick : 99) + (t.state === 'pending' ? 1 : 0),
    0,
  );
  return { last, thinking, shownWords, stick };
}
