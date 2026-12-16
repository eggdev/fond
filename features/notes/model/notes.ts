import * as Commands from '@features/notes/model/notes/commands';
import * as Definition from '@features/notes/model/notes/definition';
import { DismissRefusal } from '@features/notes/model/notes/dismiss-refusal';
import * as Init from '@features/notes/model/notes/init';
import { LoadSpace } from '@features/notes/model/notes/load-space';
import { update } from '@features/notes/model/notes/update';
import * as Notes from '@repo/notes/contract/notes';
import * as Rows from '@repo/notes/ui/note-rows';
import { PendingCount } from '@repo/sync/ui/pending-count';
import { Array, Layer, Option } from 'effect';
import { AsyncResult } from 'effect/reactivity';

export const { notesDefinition } = Definition;
export const NotesMessage = notesDefinition.message;
export type NotesModel = typeof notesDefinition.model.Type;
export const notesLogic = { init: Init.init, update };
export const notesLayers = Layer.mergeAll(
  LoadSpace.layer,
  Commands.WriteNote.layer,
  DismissRefusal.layer,
  Rows.NoteRows.layer,
  PendingCount.layer,
);

function refusedCopy(mode: NotesModel['mode']) {
  return mode === 'delete'
    ? 'The note was not deleted. Try again.'
    : 'Your changes were not saved. Check the title and try again.';
}

function editorError(model: NotesModel, selected: Notes.Note | undefined) {
  if (model.refused) {
    return refusedCopy(model.mode);
  }
  if (model.mode === 'edit' && !selected) {
    return 'This note was deleted. Copy your draft before closing.';
  }
  if (model.title.length > Notes.maxTitleLength) {
    return `Use at most ${Notes.maxTitleLength} characters.`;
  }
  return model.mode === 'edit' && selected?.title !== model.original
    ? 'This note changed on another device. Saving replaces its current title.'
    : undefined;
}

export function notesContent(_spaceId: string, queries: Definition.Queries, model: NotesModel) {
  const state = Definition.collectionState(queries, model);
  const collection = AsyncResult.isSuccess(queries.notes) ? queries.notes.value : undefined;
  const all = state === 'ready' ? (collection?.rows ?? []) : [];
  const search = model.query.trim().toLowerCase();
  const rows = search
    ? Array.filter(all, (note) => note.title.toLowerCase().includes(search))
    : all;
  const selected = Array.findFirst(all, (note) => note.id === model.selectedId).pipe(
    Option.getOrUndefined,
  );
  return {
    state,
    now: collection?.now ?? 0,
    spaceName: collection?.spaceName ?? '',
    rows,
    total: all.length,
    selected,
    pending: AsyncResult.isSuccess(queries.pending) && queries.pending.value > 0,
    error: state === 'ready' ? editorError(model, selected) : undefined,
    canSave: state === 'ready' && Definition.canSave(model, selected),
    dirty: model.title !== model.original,
  };
}
export type NotesContent = ReturnType<typeof notesContent>;

const compact = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const detailed = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});
function formatDate(formatter: Intl.DateTimeFormat, iso: string) {
  const date = Date.parse(iso);
  return Number.isFinite(date) ? formatter.format(date) : 'Unknown date';
}
const clock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
const calendarDay = new Intl.DateTimeFormat('en-US', { dateStyle: 'short' });
export function noteDate(iso: string, now: number) {
  const date = Date.parse(iso);
  return Number.isFinite(date) && calendarDay.format(date) === calendarDay.format(now)
    ? clock.format(date)
    : formatDate(compact, iso);
}
export const noteTimestamp = (iso: string) => formatDate(detailed, iso);
