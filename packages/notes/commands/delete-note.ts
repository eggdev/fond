import * as Crud from '@repo/notes/contract/crud';
import * as Notes from '@repo/notes/contract/notes';
import * as ContractCommand from '@repo/sync/contract/command';

export const deleteNoteLocal = ContractCommand.localChange(Notes.deleteNote, (draft, input) => {
  const note = draft.get(Notes.noteRecord, input.id);
  if (note && Crud.deletedNote(note, input.id) === undefined) {
    draft.remove(Notes.noteRecord, input.id);
  }
});
