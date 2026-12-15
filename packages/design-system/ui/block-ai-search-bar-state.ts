import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiSearchBarData from '@repo/design-system/ui/block-ai-search-bar-data';
import { defaultSearchWordMs } from '@repo/design-system/ui/block-ai-search-bar-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const SearchMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Moved: { delta: Schema.Number },
  Hovered: { index: Schema.Number },
  Chose: { index: Schema.Number },
  Entered: {},
  Escaped: {},
  Cleared: {},
  Stopped: {},
  Dismissed: {},
  Beat: {},
});

export const searchSpec = {
  name: 'DesignSystemBlockAiSearchBar',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    wordMs: Schema.optional(Schema.Number),
    reducedMotion: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({
    query: Schema.String,
    /** The highlighted row, or -1 for none. */
    active: Schema.Number,
    recents: Schema.Array(Schema.String),
    /** The answer: none, running (waiting, then streaming), done, or stopped. */
    answer: Schema.Literals(['none', 'running', 'done', 'stopped']),
    /** What the answer was asked about. */
    asked: Schema.String,
    tick: Schema.Number,
    opened: Schema.String,
    /** Counts requests to put focus back in the box. */
    focusSeq: Schema.Number,
  }),
  message: SearchMessage,
} as const;

type SearchModel = typeof searchSpec.model.Type;
const definition = Component.define(searchSpec);
const Message = SearchMessage;
type Update = Component.Update<
  SearchModel,
  typeof Message.Type,
  never,
  typeof searchSpec.props.Type
>;

const noAnswer = { answer: 'none', asked: '', tick: 0 } as const;

/** Run what a row does: a recent or suggestion fills the box, Ask starts the answer, a record opens. */
function choose($: Update, index: number) {
  const m = $.model;
  const entry = BlockAiSearchBarData.entriesFor(m.query, m.recents)[index];
  if (entry === undefined) {
    return m;
  }
  const remember = (q: string) => [q, ...m.recents.filter((r) => r !== q)].slice(0, 4);
  if (entry.type === 'recent' || entry.type === 'try') {
    return $.evolve({ query: entry.query, active: -1, ...noAnswer, opened: '' });
  }
  if (entry.type === 'ask') {
    const asked = m.query.trim();
    const total = BlockAiSearchBarData.LEAD + BlockAiSearchBarData.answerPieces(asked).length;
    return $.evolve({
      answer: $.props.reducedMotion === true ? 'done' : 'running',
      asked,
      tick: $.props.reducedMotion === true ? total : 0,
      active: index,
      opened: '',
      recents: remember(asked),
    });
  }
  return $.evolve({
    opened: entry.record.title,
    active: index,
    recents: remember(m.query.trim()),
  });
}

const initialRecents: ReadonlyArray<string> = [...BlockAiSearchBarData.INITIAL_RECENT];

const state = {
  init: definition.init(() => ({
    query: '',
    active: -1,
    recents: initialRecents,
    answer: 'none' as const,
    asked: '',
    tick: 0,
    opened: '',
    focusSeq: 0,
  })),
  update: definition.update({
    Typed: ($, { value }) => $.evolve({ query: value, active: -1, ...noAnswer, opened: '' }),
    Moved: ($, { delta }) => {
      const count = BlockAiSearchBarData.entriesFor($.model.query, $.model.recents).length;
      if (count === 0) {
        return $.model;
      }
      const from = $.model.active;
      if (from < 0) {
        return $.evolve({ active: delta > 0 ? 0 : count - 1 });
      }
      return $.evolve({ active: (from + delta + count) % count });
    },
    Hovered: ($, { index }) => ($.model.active === index ? $.model : $.evolve({ active: index })),
    Chose: ($, { index }) => choose($, index),
    Entered: ($) =>
      choose($, $.model.query.trim() === '' ? $.model.active : Math.max(0, $.model.active)),
    Escaped: ($) => {
      const m = $.model;
      if (m.answer === 'running') {
        return $.evolve({ answer: 'stopped' });
      }
      if (m.answer !== 'none') {
        return $.evolve({ ...noAnswer });
      }
      return m.query === '' ? m : $.evolve({ query: '', active: -1, opened: '' });
    },
    Cleared: ($) =>
      $.evolve({
        query: '',
        active: -1,
        ...noAnswer,
        opened: '',
        focusSeq: $.model.focusSeq + 1,
      }),
    Stopped: ($) => ($.model.answer === 'running' ? $.evolve({ answer: 'stopped' }) : $.model),
    Dismissed: ($) => $.evolve({ ...noAnswer, focusSeq: $.model.focusSeq + 1 }),
    Beat: ($) => {
      const m = $.model;
      if (m.answer !== 'running') {
        return m;
      }
      const total = BlockAiSearchBarData.LEAD + BlockAiSearchBarData.answerPieces(m.asked).length;
      return $.evolve(m.tick + 1 >= total ? { tick: total, answer: 'done' } : { tick: m.tick + 1 });
    },
  }),
  /** The answer's clock: one beat at a time while it runs, restarted at each beat and stopped the moment the answer is. */
  subscriptions: definition.subscriptions(({ model, props }) => [
    AgentKit.beatSubscription(
      'block-ai-search-bar-beat',
      model.answer === 'running',
      [model.tick, model.asked.length],
      props.wordMs ?? defaultSearchWordMs,
      Message.Beat(),
    ),
  ]),
};

export const searchState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** What a key in the search box asks for. */
export function searchKey(key: string) {
  if (key === 'ArrowDown') {
    return Message.Moved({ delta: 1 });
  }
  if (key === 'ArrowUp') {
    return Message.Moved({ delta: -1 });
  }
  if (key === 'Enter') {
    return Message.Entered();
  }
  return key === 'Escape' ? Message.Escaped() : undefined;
}

function footerOf(
  model: SearchModel,
  running: boolean,
  searching: boolean,
  found: number,
  touch: boolean,
): string {
  if (running) {
    return 'Asking Fernhill';
  }
  if (model.answer === 'stopped') {
    return 'Answer stopped';
  }
  if (model.opened !== '') {
    return `Opened ${model.opened}`;
  }
  if (searching) {
    return `${found} ${found === 1 ? 'result' : 'results'}`;
  }
  return touch ? 'Tap a row to open it' : 'Arrows move, Enter opens, Escape clears';
}

/** What a view draws from the model. */
export function searchView(model: SearchModel, touch = false) {
  const { query } = model;
  const searching = query.trim() !== '';
  const entries = BlockAiSearchBarData.entriesFor(query, model.recents);
  const found = BlockAiSearchBarData.search(query);
  const pieces = model.answer === 'none' ? [] : BlockAiSearchBarData.answerPieces(model.asked);
  const running = model.answer === 'running';
  const shown = pieces.slice(0, Math.max(0, model.tick - BlockAiSearchBarData.LEAD));
  const footer = footerOf(model, running, searching, found.length, touch);
  return { query, searching, entries, found, pieces, running, shown, footer };
}
