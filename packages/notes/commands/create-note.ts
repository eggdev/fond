import * as Crud from '@repo/notes/contract/crud';
import * as Notes from '@repo/notes/contract/notes';
import * as ContractCommand from '@repo/sync/contract/command';

/** A repeated create preserves the first record, matching the server. */
export const createNoteLocal = ContractCommand.localChange(Notes.createNote, (draft, input) =>
  draft.put(
    Notes.noteRecord,
    Crud.createdNote(
      draft.get(Notes.noteRecord, input.id),
      input.id,
      input.spaceId,
      input.title,
      input.at,
    ),
  ),
);
