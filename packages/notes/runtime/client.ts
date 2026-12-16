import { createNoteLocal } from '@repo/notes/commands/create-note';
import { deleteNoteLocal } from '@repo/notes/commands/delete-note';
import { renameNoteLocal } from '@repo/notes/commands/rename-note';
import * as Notes from '@repo/notes/contract/notes';
import * as Define from '@repo/sync/contract/define';

/**
 * The client half of the notes package: its contract and the local change of
 * each command that shows at once. A command with `waits: 'local'` and no local
 * change here does not compile. The client apps list it in `packages`.
 */
export const notesClient = Define.clientPackage(Notes.notesContract, [
  createNoteLocal,
  renameNoteLocal,
  deleteNoteLocal,
]);
