import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentBuilderData from '@repo/design-system/ui/block-agent-builder-data';
import type { Live, Msg } from '@repo/design-system/ui/block-agent-builder-data';
import { Match, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const BuilderMessage = UiSchema.TaggedEnum({
  Beat: {},
  Tab: { value: Schema.String },
  EditName: {},
  Name: { value: Schema.String },
  SaveName: {},
  CancelName: {},
  Model: { value: Schema.String },
  Instructions: { value: Schema.String },
  Tool: { index: Schema.Number, on: Schema.Boolean },
  Files: { files: Schema.Array(BlockAgentBuilderData.FileSchema) },
  RemoveFile: { index: Schema.Number },
  Publish: {},
  CancelPublish: {},
  Draft: { value: Schema.String },
  Ask: { value: Schema.String },
  Stop: {},
});

export const builderSpec = {
  name: 'DesignSystemAgentBuilder',
  props: Schema.Struct({ beatMs: Schema.Number, className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    tab: Schema.Literals(['configure', 'test']),
    config: BlockAgentBuilderData.ConfigSchema,
    published: BlockAgentBuilderData.ConfigSchema,
    /** The configuration being published, until it goes live. */
    snap: Schema.NullOr(BlockAgentBuilderData.ConfigSchema),
    version: Schema.Number,
    /** Beats into a publish, or -1 when none runs. */
    publishing: Schema.Number,
    editing: Schema.Boolean,
    nameDraft: Schema.String,
    msgs: Schema.Array(BlockAgentBuilderData.MsgSchema),
    live: Schema.NullOr(BlockAgentBuilderData.LiveSchema),
    draft: Schema.String,
    run: Schema.Number,
    /** Beats since the app opened: the subscription restarts at each one. */
    beat: Schema.Number,
    note: Schema.String,
  }),
  message: BuilderMessage,
} as const;

export type BuilderModel = typeof builderSpec.model.Type;
type Model = BuilderModel;
type Update = Component.Update<
  Model,
  typeof BuilderMessage.Type,
  never,
  typeof builderSpec.props.Type
>;
type Msgs = typeof BuilderMessage.Type;

const publishBeat = (model: Model) => {
  if (model.publishing < 0) {
    return { patch: {}, note: '' };
  }
  const publishing = model.publishing + 1;
  if (publishing >= BlockAgentBuilderData.PUBLISH_BEATS && model.snap !== null) {
    return {
      patch: { publishing: -1, snap: null, published: model.snap, version: model.version + 1 },
      note: `Version ${model.version + 1} is live.`,
    };
  }
  return { patch: { publishing }, note: '' };
};

const liveBeat = (model: Model) => {
  const { live } = model;
  if (live === null) {
    return { live, msgs: model.msgs, note: '' };
  }
  if (live.phase === 'tool') {
    const beats = live.beats + 1;
    const next: Live =
      beats >= BlockAgentBuilderData.TOOL_BEATS
        ? { ...live, phase: 'stream', beats: 0 }
        : { ...live, beats };
    return { live: next, msgs: model.msgs, note: '' };
  }
  const total = AgentKit.tokenize(live.text).length;
  const shown = Math.min(total, live.shown + BlockAgentBuilderData.WORDS_PER_BEAT);
  if (shown < total) {
    return { live: { ...live, shown }, msgs: model.msgs, note: '' };
  }
  const reply: Msg = { role: 'agent', text: live.text, tool: live.tool, stopped: false };
  return { live: null, msgs: [...model.msgs, reply], note: 'The agent answered.' };
};

const beat = ($: Update) => {
  const { model } = $;
  const pub = publishBeat(model);
  const chat = liveBeat(model);
  const note = chat.note === '' ? pub.note : chat.note;
  return $.evolve({
    ...pub.patch,
    live: chat.live,
    msgs: chat.msgs,
    beat: model.beat + 1,
    ...(note === '' ? {} : { note }),
  });
};

const files = ($: Update, m: Extract<Msgs, { _tag: 'Files' | 'RemoveFile' }>) => {
  const { config } = $.model;
  if (m._tag === 'RemoveFile') {
    return $.evolve({
      config: { ...config, files: config.files.filter((_, i) => i !== m.index) },
      note: `${config.files[m.index]?.name ?? 'File'} removed.`,
    });
  }
  const have = new Set(config.files.map((f) => f.name));
  const fresh = m.files.filter((f) => !have.has(f.name));
  if (fresh.length === 0) {
    return $.evolve({ note: 'That file is already added.' });
  }
  return $.evolve({
    config: { ...config, files: [...config.files, ...fresh] },
    note: `${fresh.map((f) => f.name).join(', ')} added.`,
  });
};

const configure = (
  $: Update,
  m: Extract<
    Msgs,
    { _tag: 'Model' | 'Instructions' | 'Tool' | 'SaveName' | 'Files' | 'RemoveFile' }
  >,
) => {
  const { model } = $;
  const { config } = model;
  return Match.value(m).pipe(
    Match.tagsExhaustive({
      Model: ({ value }) =>
        $.evolve({ config: { ...config, model: value }, note: `Model is ${value}.` }),
      Instructions: ({ value }) =>
        $.evolve({
          config: { ...config, instructions: value.slice(0, BlockAgentBuilderData.LIMIT) },
        }),
      Tool: ({ index, on }) =>
        $.evolve({
          config: { ...config, tools: config.tools.map((t, i) => (i === index ? on : t)) },
          note: `${BlockAgentBuilderData.TOOLS[index]?.name ?? 'Tool'} is ${on ? 'on' : 'off'}.`,
        }),
      SaveName: () => {
        const name = model.nameDraft.trim();
        return model.editing
          ? $.evolve({
              editing: false,
              config: { ...config, name: name === '' ? config.name : name },
            })
          : model;
      },
      Files: (msg) => files($, msg),
      RemoveFile: (msg) => files($, msg),
    }),
  );
};

const ask = ($: Update, value: string) => {
  const { model } = $;
  const q = value.trim();
  if (q === '' || model.live !== null) {
    return model;
  }
  const a = BlockAgentBuilderData.answer(q, model.config);
  const user: Msg = { role: 'user', text: q, tool: undefined, stopped: false };
  return $.evolve({
    msgs: [...model.msgs, user],
    live: {
      tool: a.tool,
      text: a.text,
      phase: a.tool === undefined ? 'stream' : 'tool',
      beats: 0,
      shown: 0,
    },
    draft: '',
    tab: 'test',
    run: model.run + 1,
  });
};

const stop = ($: Update) => {
  const { model } = $;
  const { live } = model;
  if (live === null) {
    return model;
  }
  const partial =
    live.phase === 'tool' ? '' : AgentKit.tokenize(live.text).slice(0, live.shown).join('').trim();
  const reply: Msg = {
    role: 'agent',
    text: partial,
    tool: live.phase === 'tool' ? undefined : live.tool,
    stopped: true,
  };
  return $.evolve({ msgs: [...model.msgs, reply], live: null, note: 'Stopped.' });
};

const publish = ($: Update, cancel: boolean) => {
  const { model } = $;
  if (cancel) {
    return model.publishing >= 0
      ? $.evolve({ publishing: -1, snap: null, note: 'Publishing cancelled.' })
      : model;
  }
  return model.publishing >= 0 || BlockAgentBuilderData.same(model.config, model.published)
    ? model
    : $.evolve({ publishing: 0, snap: model.config, run: model.run + 1, note: 'Publishing.' });
};

export const builderState = {
  init: (): Model => ({
    tab: 'configure',
    config: BlockAgentBuilderData.START,
    published: BlockAgentBuilderData.START,
    snap: null,
    version: 3,
    publishing: -1,
    editing: false,
    nameDraft: '',
    msgs: [],
    live: null,
    draft: '',
    run: 0,
    beat: 0,
    note: '',
  }),
  update: ($: Update, m: Msgs) =>
    BuilderMessage.match(m, {
      Beat: () => beat($),
      Tab: ({ value }) => $.evolve({ tab: value === 'test' ? 'test' : 'configure' }),
      EditName: () => $.evolve({ editing: true, nameDraft: $.model.config.name }),
      Name: ({ value }) => $.evolve({ nameDraft: value }),
      CancelName: () => $.evolve({ editing: false }),
      Model: (msg) => configure($, msg),
      Instructions: (msg) => configure($, msg),
      Tool: (msg) => configure($, msg),
      SaveName: (msg) => configure($, msg),
      Files: (msg) => configure($, msg),
      RemoveFile: (msg) => configure($, msg),
      Publish: () => publish($, false),
      CancelPublish: () => publish($, true),
      Draft: ({ value }) => $.evolve({ draft: value }),
      Ask: ({ value }) => ask($, value),
      Stop: () => stop($),
    }),
  /** One beat at a time while a test answer or a publish runs; Stop or Escape ends it at once. */
  subscriptions: ({
    model,
    props,
  }: {
    readonly model: Model;
    readonly props: { readonly beatMs: number };
  }) => [
    AgentKit.beatSubscription(
      'agent-builder-beat',
      model.live !== null || model.publishing >= 0,
      [model.run, model.beat],
      props.beatMs,
      BuilderMessage.Beat(),
    ),
  ],
};
