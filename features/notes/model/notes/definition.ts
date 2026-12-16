import type { Update } from '@repo/application/ui/update';
import * as Notes from '@repo/notes/contract/notes';
import * as Rows from '@repo/notes/ui/note-rows';
import { PendingCount } from '@repo/sync/ui/pending-count';
import { Array, Option, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Component, UiSchema } from 'effect/ui';
import { evolve } from 'effect/ui/UiStruct';

const Tab = Schema.Literals(['notes', 'spaces']);
const Mode = Schema.Literals(['list', 'detail', 'more', 'edit', 'new', 'delete', 'discard']);

export const NotesMessage = UiSchema.TaggedEnum({
  ChangedTab: { tab: Tab },
  ChangedPage: { page: Schema.Number },
  OpenedSearch: {},
  CancelledSearch: {},
  UpdatedQuery: { query: Schema.String },
  OpenedNote: { id: Schema.String },
  ClickedMore: { id: Schema.String },
  ClickedEdit: { id: Schema.String },
  ClickedNew: {},
  UpdatedTitle: { title: Schema.String },
  SubmittedNote: {},
  ClickedDelete: { id: Schema.String },
  ConfirmedDelete: {},
  ClickedClose: {},
  CancelledAction: {},
  DiscardedDraft: {},
  Retried: {},
  LoadedSpace: { loaded: Schema.Boolean, revision: Schema.Number },
  ReceivedRows: { available: Schema.Boolean, actorKey: Schema.String },
});

const Model = Schema.Struct({
  tab: Tab,
  query: Schema.String,
  page: Schema.Number,
  searchOpen: Schema.Boolean,
  previousQuery: Schema.String,
  previousPage: Schema.Number,
  mode: Mode,
  returnTo: Schema.Literals(['list', 'detail']),
  selectedId: Schema.String,
  title: Schema.String,
  original: Schema.String,
  load: Schema.Literals(['waiting', 'loaded', 'failed', 'unavailable']),
  actorKey: Schema.NullOr(Schema.String),
  revision: Schema.Number,
  refused: Schema.Boolean,
  retry: Schema.Option(Schema.String),
});
export type NotesModel = typeof Model.Type;

export const closed = {
  mode: 'list',
  returnTo: 'list',
  selectedId: '',
  title: '',
  original: '',
  refused: false,
  retry: Option.none<string>(),
} as const;

export const notesDefinition = {
  name: 'NotesScreen',
  props: Schema.Struct({
    spaceId: Schema.String,
    name: Schema.optional(Schema.String),
    destinations: Schema.optional(
      Schema.Array(Schema.Struct({ label: Schema.String, href: Schema.String })),
    ),
  }),
  model: Model,
  message: NotesMessage,
  // Back can restore the list context. Drafts and records must never seed another session.
  restore: (model: NotesModel) => evolve(model, { ...closed, load: 'waiting', revision: 0 }),
  queries: {
    pending: { query: PendingCount, args: () => ({}), restore: false as const },
    notes: {
      query: Rows.NoteRows,
      restore: false as const,
      args: ({ props }: { props: { spaceId: string } }) => ({ spaceId: props.spaceId }),
      onChange: (
        result: AsyncResult.AsyncResult<
          { readonly available: boolean; readonly actorKey: string },
          unknown
        >,
      ) =>
        AsyncResult.isSuccess(result)
          ? NotesMessage.ReceivedRows({
              available: result.value.available,
              actorKey: result.value.actorKey,
            })
          : undefined,
    },
  },
};

export const NotesDef = Component.define(notesDefinition);
export type Context = Update<typeof NotesDef>;
export type Queries = Component.Helper<typeof NotesDef>['queries'];

export function collectionState(
  queries: Queries,
  model: NotesModel,
): 'loading' | 'ready' | 'error' | 'unavailable' {
  if (AsyncResult.isFailure(queries.notes)) {
    return 'error';
  }
  if (!AsyncResult.isSuccess(queries.notes) || queries.notes.value.actorKey !== model.actorKey) {
    return 'loading';
  }
  if (!queries.notes.value.available) {
    return 'unavailable';
  }
  if (model.load === 'loaded' || Array.isReadonlyArrayNonEmpty(queries.notes.value.rows)) {
    return 'ready';
  }
  return model.load === 'failed' ? 'error' : 'loading';
}

export function canSave(model: NotesModel, selected: Notes.Note | undefined) {
  const title = model.title.trim();
  return (
    title !== '' &&
    model.title.length <= Notes.maxTitleLength &&
    (model.mode === 'new' ||
      (model.mode === 'edit' && selected !== undefined && title !== selected.title))
  );
}
