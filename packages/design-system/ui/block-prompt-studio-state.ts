import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockPromptStudioData from '@repo/design-system/ui/block-prompt-studio-data';
import type { Version } from '@repo/design-system/ui/block-prompt-studio-data';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockPromptStudioMessage = UiSchema.TaggedEnum({
  Tab: { value: Schema.String },
  Edited: { value: Schema.String, caret: Schema.Number },
  Moved: { delta: Schema.Number },
  Chose: { index: Schema.Number },
  Dismissed: {},
  Compared: {},
  CasePicked: { index: Schema.Number },
  FieldTyped: { name: Schema.String, value: Schema.String },
  Ran: {},
  Stopped: {},
  Tick: { n: Schema.Number },
  Selected: { n: Schema.Number },
  Promoted: {},
  Undone: {},
  PickedModel: { id: Schema.String },
});

export const blockPromptStudioSpec = {
  name: 'DesignSystemBlockPromptStudio',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    versions: Schema.Array(BlockPromptStudioData.VersionSchema),
    sel: Schema.Number,
    tab: Schema.String,
    caret: Schema.Number,
    pick: Schema.Number,
    dismissed: Schema.Boolean,
    compare: Schema.Boolean,
    values: Schema.Record(Schema.String, Schema.String),
    production: Schema.Number,
    previous: Schema.Number,
    note: Schema.String,
    modelId: Schema.String,
    phase: Schema.Literals(['idle', 'live', 'done', 'stopped']),
    tick: Schema.Number,
    run: Schema.Number,
    reply: Schema.String,
    shown: Schema.Number,
  }),
  message: BlockPromptStudioMessage,
} as const;

const definition = Component.define(blockPromptStudioSpec);
const Message = BlockPromptStudioMessage;

const state = {
  init: definition.init(() => ({
    versions: BlockPromptStudioData.VERSIONS,
    sel: 4,
    tab: 'user',
    caret: 0,
    pick: 0,
    dismissed: true,
    compare: false,
    values: BlockPromptStudioData.CASES[0]?.values ?? {},
    production: 3,
    previous: 0,
    note: '',
    modelId: 'larch-flash',
    phase: 'idle' as const,
    tick: 0,
    run: 0,
    reply: '',
    shown: 0,
  })),
  update: definition.update({
    Tab: ($, { value }) => $.evolve({ tab: value, pick: 0, dismissed: true }),
    Edited: ($, { value, caret }) => {
      const m = $.model;
      const key = m.tab === 'system' ? 'system' : 'user';
      const same = m.versions.find((v) => v.n === m.sel)?.[key] === value;
      return $.evolve({
        versions: m.versions.map((v) => (v.n === m.sel ? { ...v, [key]: value } : v)),
        caret,
        pick: same ? m.pick : 0,
        dismissed: same ? m.dismissed : false,
      });
    },
    Moved: ($, { delta }) => {
      const m = $.model;
      const current = m.versions.find((v) => v.n === m.sel) ?? m.versions[0];
      if (current === undefined) {
        return m;
      }
      const items = BlockPromptStudioData.optionsFor(
        m.tab === 'system' ? current.system : current.user,
        m.caret,
      );
      return items.length === 0
        ? m
        : $.evolve({ pick: (((m.pick + delta) % items.length) + items.length) % items.length });
    },
    Chose: ($, { index }) => {
      const m = $.model;
      const key = m.tab === 'system' ? 'system' : 'user';
      const current = m.versions.find((v) => v.n === m.sel) ?? m.versions[0];
      if (current === undefined) {
        return m;
      }
      const value = current[key];
      const at = BlockPromptStudioData.braceAt(value, m.caret);
      const name = BlockPromptStudioData.optionsFor(value, m.caret)[index];
      if (at === null || name === undefined) {
        return m;
      }
      const inserted = `{{${name}}}`;
      const next = value.slice(0, at.start) + inserted + value.slice(m.caret);
      return $.evolve({
        versions: m.versions.map((v) => (v.n === m.sel ? { ...v, [key]: next } : v)),
        caret: at.start + inserted.length,
        pick: 0,
        dismissed: true,
      });
    },
    Dismissed: ($) => $.evolve({ dismissed: true }),
    Compared: ($) => $.evolve({ compare: !$.model.compare }),
    CasePicked: ($, { index }) =>
      $.evolve({ values: { ...$.model.values, ...BlockPromptStudioData.CASES[index]?.values } }),
    FieldTyped: ($, { name, value }) => $.evolve({ values: { ...$.model.values, [name]: value } }),
    Ran: ($) => {
      const m = $.model;
      if (m.phase === 'live') {
        return m;
      }
      const version = m.versions.find((v) => v.n === m.sel) ?? m.versions[0];
      if (version === undefined) {
        return m;
      }
      return $.evolve({
        phase: 'live' as const,
        tick: 0,
        run: m.run + 1,
        reply: BlockPromptStudioData.replyFor(version, m.values),
        shown: 0,
      });
    },
    Stopped: ($) => {
      const m = $.model;
      return m.phase === 'live'
        ? $.evolve({
            phase: 'stopped' as const,
            shown: Math.max(0, m.tick - BlockPromptStudioData.PROMPT_LEAD),
          })
        : m;
    },
    Tick: ($, { n }) => {
      const m = $.model;
      if (m.phase !== 'live') {
        return m;
      }
      const total = BlockPromptStudioData.PROMPT_LEAD + BlockReplyData.words(m.reply).length;
      return n >= total ? $.evolve({ phase: 'done' as const, tick: total }) : $.evolve({ tick: n });
    },
    Selected: ($, { n }) => $.evolve({ sel: n, dismissed: true, pick: 0, compare: false }),
    Promoted: ($) => {
      const m = $.model;
      return m.sel === m.production
        ? m
        : $.evolve({
            previous: m.production,
            production: m.sel,
            compare: false,
            note: `v${m.sel} is now in production.`,
          });
    },
    Undone: ($) => {
      const m = $.model;
      return m.previous === 0
        ? m
        : $.evolve({
            production: m.previous,
            previous: 0,
            note: `Back to v${m.previous} in production.`,
          });
    },
    PickedModel: ($, { id }) => $.evolve({ modelId: id }),
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    AgentKit.beatSubscription(
      'block-prompt-studio-tick',
      model.phase === 'live',
      [model.run, model.tick],
      BlockPromptStudioData.PROMPT_WORD_MS,
      Message.Tick({ n: model.tick + 1 }),
    ),
  ]),
};

type Model = typeof blockPromptStudioSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockPromptStudioSpec.props.Type
>;

const blockPromptStudioStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

function statusTextOf(phase: Model['phase'], thinking: boolean, live: boolean) {
  if (phase === 'idle') {
    return 'Run the test to see a reply.';
  }
  if (thinking) {
    return 'Thinking';
  }
  if (live) {
    return 'Writing';
  }
  if (phase === 'stopped') {
    return 'Stopped.';
  }
  return 'Reply finished.';
}

export function blockPromptStudioView(model: Model) {
  const live = model.phase === 'live';
  const fallback: Version = { n: 4, title: '', saved: '', system: '', user: '' };
  const version = model.versions.find((v) => v.n === model.sel) ?? model.versions[0] ?? fallback;
  const latest = model.versions[0]?.n ?? 4;
  const tab = model.tab === 'system' ? ('system' as const) : ('user' as const);
  const text = version[tab];
  const prod =
    model.versions.find((v) => v.n === model.production) ?? model.versions[0] ?? fallback;
  const isProd = model.sel === model.production;
  const items = model.dismissed ? [] : BlockPromptStudioData.optionsFor(text, model.caret);
  const menuOpen = items.length > 0;
  const mdl = BlockReplyData.modelOf(model.modelId);
  const fields = [
    ...new Set([
      ...BlockPromptStudioData.variablesIn(version.user),
      ...BlockPromptStudioData.variablesIn(version.system),
    ]),
  ];
  const replyWords = BlockReplyData.words(model.reply);
  let count = replyWords.length;
  if (live) {
    count = Math.max(0, model.tick - BlockPromptStudioData.PROMPT_LEAD);
  } else if (model.phase === 'stopped') {
    count = model.shown;
  }
  const thinking = live && model.tick <= BlockPromptStudioData.PROMPT_LEAD;
  const statusText = statusTextOf(model.phase, thinking, live);
  let chip = 'Saved';
  if (isProd) {
    chip = 'Production';
  } else if (version.n === latest) {
    chip = 'Draft';
  }

  return {
    live,
    version,
    latest,
    tab,
    text,
    prod,
    isProd,
    items,
    menuOpen,
    mdl,
    fields,
    replyWords,
    count,
    statusText,
    chip,
  };
}

type BlockPromptStudioStateUpdate = Component.Update<
  typeof blockPromptStudioSpec.model.Type,
  typeof blockPromptStudioSpec.message.Type,
  never,
  typeof blockPromptStudioSpec.props.Type
>;

export const blockPromptStudioState = {
  ...blockPromptStudioStateRaw,
  update: ($: BlockPromptStudioStateUpdate, message: typeof blockPromptStudioSpec.message.Type) =>
    blockPromptStudioStateRaw.update($, message),
};
