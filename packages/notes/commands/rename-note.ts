import * as Crud from '@repo/notes/contract/crud';
import * as Notes from '@repo/notes/contract/notes';
import * as ContractCommand from '@repo/sync/contract/command';

/** The local edit uses the verified field-preserving transition. */
export const renameNoteLocal = ContractCommand.localChange(Notes.renameNote, (draft, input) => {
  const note = draft.get(Notes.noteRecord, input.id);
  if (note) {
    draft.put(Notes.noteRecord, Crud.editedNote(note, input.title, input.at));
  }
});
