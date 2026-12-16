import * as BlockKnowledgeBaseData from '@repo/design-system/ui/block-knowledge-base-data';
import type { KbSource } from '@repo/design-system/ui/block-knowledge-base-data';
import { Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const BlockKnowledgeBaseMessage = UiSchema.TaggedEnum({
  Beat: {},
  Tab: { value: Schema.String },
  Retry: { id: Schema.Number },
  Pause: { id: Schema.Number },
  PauseAll: {},
  Resume: { id: Schema.Number },
  Remove: { id: Schema.Number },
  Undo: {},
  ToggleMenu: { menu: Schema.NullOr(Schema.Literals(['settings', 'add'])) },
  AddWebOpen: {},
  AddWebClose: {},
  Url: { value: Schema.String },
  AddWeb: {},
  AddFolder: {},
  Embed: { value: Schema.String },
  Query: { value: Schema.String },
  Ask: { value: Schema.String },
  Cancel: {},
  Rerank: { on: Schema.Boolean },
  Collapse: { key: Schema.Number },
});

const RemovedSchema = Schema.Struct({
  source: BlockKnowledgeBaseData.KbSourceSchema,
  at: Schema.Number,
});

export const blockKnowledgeBaseSpec = {
  name: 'DesignSystemBlockKnowledgeBase',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    tab: Schema.String,
    sources: Schema.Array(BlockKnowledgeBaseData.KbSourceSchema),
    uploaded: Schema.Array(BlockKnowledgeBaseData.KbPassageSchema),
    removed: Schema.NullOr(RemovedSchema),
    run: Schema.Number,
    menu: Schema.NullOr(Schema.Literals(['settings', 'add'])),
    adding: Schema.Boolean,
    url: Schema.String,
    urlError: Schema.String,
    embed: Schema.String,
    query: Schema.String,
    asked: Schema.String,
    busy: Schema.String,
    beats: Schema.Number,
    rerank: Schema.Boolean,
    applied: Schema.Boolean,
    collapsed: Schema.Array(Schema.Number),
    nextId: Schema.Number,
    note: Schema.String,
  }),
  message: BlockKnowledgeBaseMessage,
} as const;

const definition = Component.define(blockKnowledgeBaseSpec);

export type BlockKnowledgeBaseModel = (typeof blockKnowledgeBaseSpec)['model']['Type'];

const blockKnowledgeBaseStateRaw = {
  init: definition.init(() => ({
    tab: 'sources',
    sources: BlockKnowledgeBaseData.INITIAL_KB_SOURCES,
    uploaded: [],
    removed: null,
    run: 0,
    menu: null,
    adding: false,
    url: '',
    urlError: '',
    embed: BlockKnowledgeBaseData.KB_EMBEDS[0],
    query: '',
    asked: '',
    busy: '',
    beats: 0,
    rerank: false,
    applied: false,
    collapsed: [],
    nextId: 6,
    note: '',
  })),
  update: definition.update({
    Beat: ($) => {
      const m = $.model;
      const finished: string[] = [];
      const sources = m.sources.map((s): KbSource => {
        if (s.state !== 'indexing') {
          return s;
        }
        const progress = Math.min(100, s.progress + (s.rate ?? BlockKnowledgeBaseData.KB_STEP));
        if (progress < 100) {
          return { ...s, progress };
        }
        finished.push(s.name);
        return {
          ...s,
          progress: 100,
          state: 'ready',
          added: s.added === 'Oct 21' || s.added === '' ? 'just now' : s.added,
        };
      });
      let { busy } = m;
      let { beats } = m;
      let { applied } = m;
      let note = finished.length > 0 ? `${finished.join(', ')} is ready to search.` : '';
      if (busy !== '') {
        beats += 1;
        if (beats >= (busy === 'search' ? 3 : 2)) {
          if (busy === 'rerank') {
            applied = m.rerank;
          }
          if (busy === 'search') {
            note = 'Search finished.';
          } else if (m.rerank) {
            note = 'Results reranked.';
          } else {
            note = 'Results in the first order.';
          }
          busy = '';
          beats = 0;
        }
      }
      return $.evolve({ sources, busy, beats, applied, ...(note === '' ? {} : { note }) });
    },
    Tab: ($, { value }) => $.evolve({ tab: value === 'test' ? 'test' : 'sources', menu: null }),
    Retry: ($, { id }) =>
      $.evolve({
        sources: $.model.sources.map((s) =>
          s.id === id && s.state === 'failed' ? { ...s, state: 'indexing', added: 'just now' } : s,
        ),
        run: $.model.run + 1,
        note: 'Indexing started again from where it stopped.',
      }),
    Resume: ($, { id }) =>
      $.evolve({
        sources: $.model.sources.map((s) =>
          s.id === id && s.state === 'paused' ? { ...s, state: 'indexing' } : s,
        ),
        run: $.model.run + 1,
        note: 'Indexing resumed.',
      }),
    Pause: ($, { id }) =>
      $.evolve({
        sources: $.model.sources.map((s) =>
          s.id === id && s.state === 'indexing' ? { ...s, state: 'paused' } : s,
        ),
        note: 'Indexing paused.',
      }),
    PauseAll: ($) => {
      const m = $.model;
      if (m.busy !== '') {
        return $.evolve({ busy: '', beats: 0, note: 'Search cancelled.' });
      }
      if (m.adding) {
        return $.evolve({ adding: false });
      }
      return m.sources.some((s) => s.state === 'indexing')
        ? $.evolve({
            sources: m.sources.map((s) => (s.state === 'indexing' ? { ...s, state: 'paused' } : s)),
            note: 'Indexing paused.',
          })
        : $.model;
    },
    Remove: ($, { id }) => {
      const at = $.model.sources.findIndex((s) => s.id === id);
      const source = $.model.sources[at];
      if (source === undefined) {
        return $.model;
      }
      return $.evolve({
        sources: $.model.sources.filter((s) => s.id !== id),
        removed: { source, at },
        note: `${source.name} removed. Undo brings it back.`,
      });
    },
    Undo: ($) => {
      const r = $.model.removed;
      if (r === null) {
        return $.model;
      }
      const next = [...$.model.sources];
      next.splice(Math.min(r.at, next.length), 0, r.source);
      return $.evolve({
        sources: next,
        removed: null,
        note: `${r.source.name} is back.`,
      });
    },
    ToggleMenu: ($, { menu }) => $.evolve({ menu: $.model.menu === menu ? null : menu }),
    AddWebOpen: ($) =>
      $.evolve({ adding: true, url: '', urlError: '', menu: null, tab: 'sources' }),
    AddWebClose: ($) => $.evolve({ adding: false, urlError: '' }),
    Url: ($, { value }) => $.evolve({ url: value, urlError: '' }),
    AddWeb: ($) => {
      const clean = $.model.url
        .trim()
        .replace(/^https?:\/\//u, '')
        .replace(/\/$/u, '');
      if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/iu.test(clean)) {
        return $.evolve({ urlError: 'Enter a web address such as help.example.com/guide.' });
      }
      if ($.model.sources.some((s) => s.name === clean)) {
        return $.evolve({ urlError: 'That page is already a source. Enter a different address.' });
      }
      const id = $.model.nextId;
      const tone =
        BlockKnowledgeBaseData.KB_TONES[id % BlockKnowledgeBaseData.KB_TONES.length] ?? 'blue';
      const created: KbSource = {
        id,
        name: clean,
        kind: 'web',
        pages: 12,
        passages: 38,
        tokens: 11_400,
        added: 'just now',
        progress: 0,
        state: 'indexing',
        tone,
      };
      return $.evolve({
        sources: [...$.model.sources, created],
        uploaded: [
          ...$.model.uploaded,
          {
            source: id,
            where: 'File',
            text: `This passage stands in for the text of ${clean}. The demo does not fetch pages, so it matches on the address.`,
          },
        ],
        adding: false,
        nextId: id + 1,
        run: $.model.run + 1,
        note: `${clean} added. Indexing started.`,
      });
    },
    AddFolder: ($) => {
      const name = 'Shared files / Front desk';
      if ($.model.sources.some((s) => s.name === name)) {
        return $.evolve({ menu: null, note: 'That folder is already connected.' });
      }
      const id = $.model.nextId;
      const tone =
        BlockKnowledgeBaseData.KB_TONES[id % BlockKnowledgeBaseData.KB_TONES.length] ?? 'blue';
      const created: KbSource = {
        id,
        name,
        kind: 'folder',
        pages: 26,
        passages: 94,
        tokens: 36_200,
        added: 'just now',
        progress: 0,
        state: 'indexing',
        tone,
      };
      return $.evolve({
        sources: [...$.model.sources, created],
        menu: null,
        tab: 'sources',
        nextId: id + 1,
        run: $.model.run + 1,
        note: `${name} connected. Indexing started.`,
      });
    },
    Embed: ($, { value }) =>
      $.evolve({ embed: value, menu: null, note: `New sources use ${value}.` }),
    Query: ($, { value }) => $.evolve({ query: value }),
    Ask: ($, { value }) =>
      value.trim() === ''
        ? $.model
        : $.evolve({
            query: value,
            asked: value.trim(),
            busy: 'search',
            beats: 0,
            applied: $.model.rerank,
            collapsed: [],
            run: $.model.run + 1,
            note: 'Searching.',
          }),
    Cancel: ($) => $.evolve({ busy: '', beats: 0, note: 'Search cancelled.' }),
    Rerank: ($, { on }) =>
      $.evolve({
        rerank: on,
        busy: $.model.asked === '' ? '' : 'rerank',
        beats: 0,
        applied: $.model.asked === '' ? on : $.model.applied,
        run: $.model.run + 1,
        note: on ? 'Reranking.' : 'Going back to the first order.',
      }),
    Collapse: ($, { key }) =>
      $.evolve({
        collapsed: $.model.collapsed.includes(key)
          ? $.model.collapsed.filter((k) => k !== key)
          : [...$.model.collapsed, key],
      }),
  }),
  subscriptions: definition.subscriptions(({ model }) => {
    const indexing = model.sources.some((s) => s.state === 'indexing');
    return [
      (indexing || model.busy !== '') &&
        Subscription.make('block-knowledge-base-clock', model.run, () =>
          Stream.tick(`${BlockKnowledgeBaseData.KB_BEAT_MS} millis`).pipe(
            Stream.as(BlockKnowledgeBaseMessage.Beat()),
          ),
        ),
    ];
  }),
};

export function blockKnowledgeBaseView(model: BlockKnowledgeBaseModel) {
  const indexing = model.sources.filter((s) => s.state === 'indexing').length;
  const failed = model.sources.filter((s) => s.state === 'failed').length;
  const paused = model.sources.filter((s) => s.state === 'paused').length;
  const searchable = model.sources
    .filter((s) => s.state === 'ready')
    .reduce((n, s) => n + s.passages, 0);
  const searchableCount = model.sources.filter((s) => s.state === 'ready').length;
  const summary = [
    indexing > 0 ? `${indexing} indexing` : '',
    paused > 0 ? `${paused} paused` : '',
    failed > 0 ? `${failed} failed` : '',
  ].filter((x) => x !== '');
  const summaryText = summary.length === 0 ? 'All sources ready' : summary.join(', ');
  return { indexing, failed, paused, searchable, searchableCount, summaryText };
}

type BlockKnowledgeBaseStateUpdate = Component.Update<
  typeof blockKnowledgeBaseSpec.model.Type,
  typeof blockKnowledgeBaseSpec.message.Type,
  never,
  typeof blockKnowledgeBaseSpec.props.Type
>;

export const blockKnowledgeBaseState = {
  ...blockKnowledgeBaseStateRaw,
  update: ($: BlockKnowledgeBaseStateUpdate, message: typeof blockKnowledgeBaseSpec.message.Type) =>
    blockKnowledgeBaseStateRaw.update($, message),
};
