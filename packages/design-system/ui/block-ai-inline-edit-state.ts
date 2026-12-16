import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiInlineEditData from '@repo/design-system/ui/block-ai-inline-edit-data';
import type { Paras } from '@repo/design-system/ui/block-ai-inline-edit-data';
import { defaultInlineEditWordMs } from '@repo/design-system/ui/block-ai-inline-edit-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const ParasSchema = Schema.Array(Schema.Array(Schema.String));

const Review = Schema.Struct({
  /** Flat sentence indexes being rewritten. */
  indices: Schema.Array(Schema.Number),
  style: Schema.Number,
  /** One entry for each sentence: "" while undecided, then "a" (accepted) or "r" (rejected). */
  decided: Schema.Array(Schema.String),
  /** The new text of each sentence, from the sentences as they were asked. */
  texts: Schema.Array(Schema.String),
  streaming: Schema.Boolean,
  tick: Schema.Number,
});
type ReviewT = typeof Review.Type;

export const InlineEditMessage = UiSchema.TaggedEnum({
  Select: { index: Schema.Number, extend: Schema.Boolean },
  Move: { delta: Schema.Number, extend: Schema.Boolean },
  Opened: {},
  Closed: {},
  Typed: { value: Schema.String },
  Chose: { style: Schema.Number },
  Submitted: {},
  Tick: {},
  Stopped: {},
  Accepted: { at: Schema.Number },
  Rejected: { at: Schema.Number },
  AcceptedAll: {},
  Discarded: {},
  Undone: {},
  Redone: {},
  Dismissed: {},
  DraftTyped: { value: Schema.String },
  Appended: {},
});

export const inlineEditSpec = {
  name: 'DesignSystemBlockAiInlineEdit',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    wordMs: Schema.optional(Schema.Number),
  }),
  model: Schema.Struct({
    paras: ParasSchema,
    past: Schema.Array(ParasSchema),
    future: Schema.Array(ParasSchema),
    anchor: Schema.Number,
    head: Schema.Number,
    panel: Schema.Literals(['closed', 'prompt', 'review']),
    instruction: Schema.String,
    review: Schema.NullOr(Review),
    run: Schema.Number,
    /** "N sentences rewritten", shown with Undo after a rewrite is accepted. */
    summary: Schema.String,
    draft: Schema.String,
    edited: Schema.Boolean,
    /** Counts requests to move focus, so focus follows to `focusTarget`. */
    focusSeq: Schema.Number,
    focusTarget: Schema.String,
  }),
  message: InlineEditMessage,
} as const;

export type InlineEditModel = typeof inlineEditSpec.model.Type;
type M = InlineEditModel;
const Message = InlineEditMessage;
const definition = Component.define(inlineEditSpec);

const flat = (paras: Paras): ReadonlyArray<string> => paras.flat();
const focus = (m: M, target: string) => ({ focusSeq: m.focusSeq + 1, focusTarget: target });
const count = (m: M) => flat(m.paras).length;
const span = (m: M) =>
  m.head < 0
    ? []
    : globalThis.Array.from(
        { length: Math.abs(m.head - m.anchor) + 1 },
        (_, i) => Math.min(m.head, m.anchor) + i,
      );

export const countTokens = (review: ReviewT) =>
  review.texts.reduce((sum, t) => sum + AgentKit.tokenize(t).length, 0);

/** Words of each rewrite that `tick` words into the stream have reached. */
export const progress = (review: ReviewT, tick: number) => {
  let left = tick;
  return review.texts.map((t) => {
    const n = AgentKit.tokenize(t).length;
    const used = Math.max(0, Math.min(n, left));
    left -= n;
    return used;
  });
};

/** Puts accepted rewrites into the document once every change is decided and nothing is still streaming. */
const settle = (m: M, review: ReviewT): Partial<M> => {
  if (review.streaming || review.decided.some((d) => d === '')) {
    return { review };
  }
  const accepted = review.indices.filter((_, k) => review.decided[k] === 'a');
  if (accepted.length === 0) {
    return { review: null, panel: 'closed', summary: '', ...focus(m, 'doc') };
  }
  let at = 0;
  const paras = m.paras.map((p) =>
    p.map((s) => {
      const index = at++;
      const k = review.indices.indexOf(index);
      return k !== -1 && review.decided[k] === 'a' ? (review.texts[k] ?? s) : s;
    }),
  );
  return {
    review: null,
    panel: 'closed',
    paras,
    past: [...m.past, m.paras],
    future: [],
    edited: true,
    summary: `${AgentKit.plural(accepted.length, 'sentence')} rewritten`,
    ...focus(m, 'doc'),
  };
};

const decide = (m: M, at: number, value: 'a' | 'r'): Partial<M> => {
  const { review } = m;
  if (review === null) {
    return {};
  }
  const k = review.indices.indexOf(at);
  if (k === -1 || review.decided[k] !== '') {
    return {};
  }
  return settle(m, { ...review, decided: review.decided.map((d, i) => (i === k ? value : d)) });
};

/** Asks for a rewrite of the selected sentences in one style. */
const start = (m: M, style: number): Partial<M> => {
  const indices = span(m);
  if (indices.length === 0 || m.review !== null) {
    return {};
  }
  const sentences = flat(m.paras);
  const texts = indices.map((i) => BlockAiInlineEditData.rewriteOf(sentences[i] ?? '', style));
  return {
    panel: 'review',
    run: m.run + 1,
    review: { indices, style, decided: indices.map(() => ''), texts, streaming: true, tick: 0 },
  };
};

const move = (m: M, index: number, extend: boolean): Partial<M> => {
  const next = Math.max(0, Math.min(count(m) - 1, index));
  return extend && m.anchor >= 0 ? { head: next } : { anchor: next, head: next };
};

type Update = Component.Update<M, typeof Message.Type, never, typeof inlineEditSpec.props.Type>;

const tick = ($: Update): M | ReturnType<Update['evolve']> => {
  const { review } = $.model;
  if (review === null || !review.streaming) {
    return $.model;
  }
  const total = countTokens(review);
  const next = review.tick + 1;
  return $.evolve({
    review:
      next >= total ? { ...review, tick: total, streaming: false } : { ...review, tick: next },
  });
};

const stop = ($: Update) => {
  const { review } = $.model;
  if (review === null || !review.streaming) {
    return $.model;
  }
  // Keep the changes that finished writing; drop the one in progress.
  const done = progress(review, review.tick).map(
    (used, k) => used === AgentKit.tokenize(review.texts[k] ?? '').length,
  );
  const keep = (_: unknown, k: number) => done[k] === true;
  const indices = review.indices.filter(keep);
  if (indices.length === 0) {
    return $.evolve({ review: null, panel: 'closed', ...focus($.model, 'doc') });
  }
  return $.evolve({
    review: {
      ...review,
      indices,
      texts: review.texts.filter(keep),
      decided: review.decided.filter(keep),
      streaming: false,
    },
  });
};

const history = ($: Update, redo: boolean) => {
  const m = $.model;
  const target = redo ? m.future.at(-1) : m.past.at(-1);
  if (target === undefined || m.review !== null) {
    return m;
  }
  return redo
    ? $.evolve({
        paras: target,
        future: m.future.slice(0, -1),
        past: [...m.past, m.paras],
        summary: '',
        edited: true,
      })
    : $.evolve({
        paras: target,
        past: m.past.slice(0, -1),
        future: [...m.future, m.paras],
        summary: '',
        edited: m.past.length > 1,
      });
};

const state = {
  init: definition.init(() => ({
    paras: BlockAiInlineEditData.START,
    past: [],
    future: [],
    anchor: -1,
    head: -1,
    panel: 'closed' as const,
    instruction: '',
    review: null,
    run: 0,
    summary: '',
    draft: '',
    edited: false,
    focusSeq: 0,
    focusTarget: '',
  })),
  update: definition.update({
    Select: ($, { index, extend }) =>
      $.model.review === null ? $.evolve(move($.model, index, extend)) : $.model,
    Move: ($, { delta, extend }) => {
      const m = $.model;
      if (m.review !== null) {
        return m;
      }
      const first = delta > 0 ? 0 : count(m) - 1;
      const from = m.head < 0 ? first : m.head + delta;
      return $.evolve(move(m, from, extend));
    },
    Opened: ($) => {
      const m = $.model;
      if (m.review !== null) {
        return m;
      }
      return $.evolve({
        ...(m.head < 0 ? { anchor: 0, head: 0 } : {}),
        panel: 'prompt',
        instruction: '',
        summary: '',
        ...focus(m, 'prompt'),
      });
    },
    Closed: ($) =>
      $.model.review === null ? $.evolve({ panel: 'closed', ...focus($.model, 'doc') }) : $.model,
    Typed: ($, { value }) => $.evolve({ instruction: value }),
    Chose: ($, { style }) => $.evolve(start($.model, style)),
    Submitted: ($) =>
      $.model.panel === 'prompt'
        ? $.evolve(start($.model, BlockAiInlineEditData.styleOfInstruction($.model.instruction)))
        : $.model,
    Tick: ($) => tick($),
    Stopped: ($) => stop($),
    Accepted: ($, { at }) => $.evolve(decide($.model, at, 'a')),
    Rejected: ($, { at }) => $.evolve(decide($.model, at, 'r')),
    AcceptedAll: ($) => {
      const { review } = $.model;
      if (review === null || review.streaming) {
        return $.model;
      }
      return $.evolve(
        settle($.model, { ...review, decided: review.decided.map((d) => (d === '' ? 'a' : d)) }),
      );
    },
    Discarded: ($) => {
      const { review } = $.model;
      if (review === null) {
        return $.model;
      }
      return $.evolve(
        settle($.model, {
          ...review,
          streaming: false,
          decided: review.decided.map((d) => (d === '' ? 'r' : d)),
        }),
      );
    },
    Undone: ($) => history($, false),
    Redone: ($) => history($, true),
    Dismissed: ($) => $.evolve({ summary: '', ...focus($.model, 'doc') }),
    DraftTyped: ($, { value }) => $.evolve({ draft: value }),
    Appended: ($) => {
      const m = $.model;
      const text = m.draft.trim();
      if (text === '' || m.review !== null) {
        return m;
      }
      const sentence = /[.!?]$/u.test(text) ? text : `${text}.`;
      const paras = m.paras.map((p, i) => (i === m.paras.length - 1 ? [...p, sentence] : p));
      return $.evolve({
        paras,
        past: [...m.past, m.paras],
        future: [],
        draft: '',
        edited: true,
        summary: '',
      });
    },
  }),
  /** One word at a time while a rewrite streams: Stop or Escape ends the beats at once. */
  subscriptions: definition.subscriptions(({ model, props }) => [
    AgentKit.beatSubscription(
      'block-ai-inline-edit-word',
      model.review?.streaming === true,
      [model.review?.tick ?? 0, model.run],
      props.wordMs ?? defaultInlineEditWordMs,
      Message.Tick(),
    ),
  ]),
};

export const inlineEditState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** What a view draws from the model. */
export function inlineEditView(model: M) {
  const { review } = model;
  const streaming = review !== null && review.streaming;
  const sentences = flat(model.paras);
  const lo = model.head < 0 ? -1 : Math.min(model.head, model.anchor);
  const hi = model.head < 0 ? -1 : Math.max(model.head, model.anchor);
  const written = review === null ? [] : progress(review, review.tick);
  const pending = review === null ? 0 : review.decided.filter((d) => d === '').length;
  let status = 'Select a sentence';
  if (streaming) {
    status = 'Rewriting';
  } else if (review !== null) {
    status = 'Rewrite ready. Review each change.';
  } else if (model.head >= 0) {
    status = `In sentence ${model.head + 1} of ${sentences.length}`;
  }
  return {
    review,
    streaming,
    sentences,
    lo,
    hi,
    written,
    pending,
    status,
    /** The sentence the panel sits under: the last one of a rewrite, else the end of the selection. */
    promptTarget: review === null ? hi : Math.max(...review.indices),
  };
}

export type InlineEditView = ReturnType<typeof inlineEditView>;
