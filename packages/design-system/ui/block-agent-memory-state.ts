import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentMemoryData from '@repo/design-system/ui/block-agent-memory-data';
import { Match, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const NoteSchema = Schema.Struct({
  id: Schema.Number,
  cat: Schema.String,
  text: Schema.String,
  source: Schema.String,
});

export const MemoryMessage = UiSchema.TaggedEnum({
  Filtered: { cat: Schema.String },
  SearchToggled: {},
  Queried: { value: Schema.String },
  UseMemories: { on: Schema.Boolean },
  UseHistory: { on: Schema.Boolean },
  EditStarted: { id: Schema.Number },
  EditTyped: { value: Schema.String },
  EditSaved: {},
  EditCancelled: {},
  Forgot: { id: Schema.Number },
  Restored: {},
  DraftTyped: { value: Schema.String },
  DraftCategory: { cat: Schema.String },
  Added: {},
  SaveStarted: {},
  Stopped: {},
  Beat: {},
});

export const memorySpec = {
  name: 'DesignSystemAgentMemory',
  props: Schema.Struct({ wordMs: Schema.Number, className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    notes: Schema.Array(NoteSchema),
    nextId: Schema.Number,
    filter: Schema.String,
    searching: Schema.Boolean,
    query: Schema.String,
    useMemories: Schema.Boolean,
    useHistory: Schema.Boolean,
    /** The id of the note being edited, or 0. */
    editing: Schema.Number,
    editText: Schema.String,
    draft: Schema.String,
    draftCat: Schema.String,
    /** The last note forgotten, and where it sat, for Undo. */
    forgotten: Schema.NullOr(Schema.Struct({ note: NoteSchema, index: Schema.Number })),
    status: Schema.String,
    /** Saving today's chat: idle, live, done or stopped. */
    saving: Schema.Literals(['idle', 'live', 'done', 'stopped']),
    tick: Schema.Number,
    run: Schema.Number,
  }),
  message: MemoryMessage,
} as const;

export type MemoryModel = typeof memorySpec.model.Type;
type Model = MemoryModel;
type Update = Component.Update<
  Model,
  typeof MemoryMessage.Type,
  never,
  typeof memorySpec.props.Type
>;

/** The words of the suggested note, and the beats it takes to write it. */
export const suggestionWords = AgentKit.tokenize(BlockAgentMemoryData.SUGGESTION.text);
export const totalBeats = BlockAgentMemoryData.LEAD + suggestionWords.length;

const edit = (
  $: Update,
  m: Extract<typeof MemoryMessage.Type, { _tag: 'EditStarted' | 'EditSaved' | 'EditCancelled' }>,
) => {
  const { model } = $;
  return Match.value(m).pipe(
    Match.tagsExhaustive({
      EditStarted: ({ id }) =>
        $.evolve({
          editing: id,
          editText: model.notes.find((n) => n.id === id)?.text ?? '',
        }),
      EditSaved: () => {
        const text = model.editText.trim();
        if (model.editing === 0) {
          return model;
        }
        if (text === '') {
          return $.evolve({ editing: 0, editText: '' });
        }
        return $.evolve({
          notes: model.notes.map((n) => (n.id === model.editing ? { ...n, text } : n)),
          editing: 0,
          editText: '',
          status: `Updated: ${text}`,
        });
      },
      EditCancelled: () => $.evolve({ editing: 0, editText: '' }),
    }),
  );
};

const forget = ($: Update, id: number) => {
  const { model } = $;
  const index = model.notes.findIndex((n) => n.id === id);
  const note = model.notes[index];
  if (note === undefined) {
    return model;
  }
  return $.evolve({
    notes: model.notes.filter((n) => n.id !== id),
    forgotten: { note, index },
    status: `Forgot: ${note.text}`,
    editing: model.editing === id ? 0 : model.editing,
  });
};

const restore = ($: Update) => {
  const { model } = $;
  if (model.forgotten === null) {
    return model;
  }
  const next = [...model.notes];
  next.splice(Math.min(model.forgotten.index, next.length), 0, model.forgotten.note);
  return $.evolve({
    notes: next,
    forgotten: null,
    status: `Restored: ${model.forgotten.note.text}`,
  });
};

const add = ($: Update) => {
  const { model } = $;
  const text = model.draft.trim();
  if (text === '') {
    return model;
  }
  return $.evolve({
    notes: [
      ...model.notes,
      { id: model.nextId, cat: model.draftCat, text, source: BlockAgentMemoryData.TODAY },
    ],
    nextId: model.nextId + 1,
    draft: '',
    forgotten: null,
    status: `Saved: ${text}`,
  });
};

const beat = ($: Update) => {
  const { model } = $;
  if (model.saving !== 'live') {
    return model;
  }
  const tick = model.tick + 1;
  if (tick < totalBeats) {
    return $.evolve({ tick });
  }
  return $.evolve({
    saving: 'done',
    tick: totalBeats,
    notes: [
      ...model.notes,
      {
        id: model.nextId,
        cat: BlockAgentMemoryData.SUGGESTION.cat,
        text: BlockAgentMemoryData.SUGGESTION.text,
        source: "From today's chat",
      },
    ],
    nextId: model.nextId + 1,
    forgotten: null,
    status: `Saved: ${BlockAgentMemoryData.SUGGESTION.text}`,
  });
};

const view = (
  $: Update,
  m: Extract<
    typeof MemoryMessage.Type,
    { _tag: 'Filtered' | 'SearchToggled' | 'Queried' | 'UseMemories' | 'UseHistory' }
  >,
) => {
  const { model } = $;
  return Match.value(m).pipe(
    Match.tagsExhaustive({
      Filtered: ({ cat }) => $.evolve({ filter: cat }),
      SearchToggled: () => $.evolve({ searching: !model.searching, query: '' }),
      Queried: ({ value }) => $.evolve({ query: value }),
      UseMemories: ({ on }) =>
        $.evolve({
          useMemories: on,
          status: on ? 'Fern will use your saved notes.' : 'Fern will not use your saved notes.',
        }),
      UseHistory: ({ on }) =>
        $.evolve({
          useHistory: on,
          status: on
            ? 'Fern can suggest notes from chats.'
            : 'Fern will not suggest notes from chats.',
        }),
    }),
  );
};

const run = (
  $: Update,
  m: Extract<typeof MemoryMessage.Type, { _tag: 'SaveStarted' | 'Stopped' }>,
) => {
  const { model } = $;
  if (m._tag === 'SaveStarted') {
    return model.saving === 'live' || !model.useHistory
      ? model
      : $.evolve({ saving: 'live', tick: 0, run: model.run + 1, status: '' });
  }
  return model.saving === 'live'
    ? $.evolve({ saving: 'stopped', status: 'Stopped. Nothing was saved.' })
    : model;
};

export const memoryState = {
  init: (): Model => ({
    notes: BlockAgentMemoryData.NOTES,
    nextId: 8,
    filter: 'All',
    searching: false,
    query: '',
    useMemories: true,
    useHistory: true,
    editing: 0,
    editText: '',
    draft: '',
    draftCat: 'Preferences',
    forgotten: null,
    status: '',
    saving: 'idle',
    tick: 0,
    run: 0,
  }),
  update: ($: Update, m: typeof MemoryMessage.Type) =>
    MemoryMessage.match(m, {
      Filtered: (msg) => view($, msg),
      SearchToggled: (msg) => view($, msg),
      Queried: (msg) => view($, msg),
      UseMemories: (msg) => view($, msg),
      UseHistory: (msg) => view($, msg),
      EditStarted: (msg) => edit($, msg),
      EditSaved: (msg) => edit($, msg),
      EditCancelled: (msg) => edit($, msg),
      EditTyped: ({ value }) => $.evolve({ editText: value }),
      Forgot: ({ id }) => forget($, id),
      Restored: () => restore($),
      DraftTyped: ({ value }) => $.evolve({ draft: value }),
      DraftCategory: ({ cat }) => $.evolve({ draftCat: cat }),
      Added: () => add($),
      SaveStarted: (msg) => run($, msg),
      Stopped: (msg) => run($, msg),
      Beat: () => beat($),
    }),
  /** One word at a time while today's chat is written into a note. Stop or Escape ends the run. */
  subscriptions: ({
    model,
    props,
  }: {
    readonly model: Model;
    readonly props: { readonly wordMs: number };
  }) => [
    AgentKit.beatSubscription(
      'agent-memory-beat',
      model.saving === 'live',
      [model.run, model.tick],
      props.wordMs,
      MemoryMessage.Beat(),
    ),
  ],
};
