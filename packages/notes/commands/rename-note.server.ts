import * as Access from '@repo/access/contract/access';
import * as Notes from '@repo/notes/contract/notes';
import * as RepoNotes from '@repo/notes/repo/notes';
import { serverChange } from '@repo/sync/commands/server-change.server';
import { Clock, Effect } from 'effect';

/**
 * Renames a note of the actor's organization, in a space the actor is a member
 * of. A note of another organization does not exist here.
 */
export const renameNoteServer = serverChange(Notes.renameNote, {
  group: (input, { db, actor }) =>
    RepoNotes.findNote(db, actor.organizationId, input.id).pipe(
      Effect.map((note) => (note ? Access.spaceGroup.of(note.spaceId) : null)),
    ),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      const note = yield* RepoNotes.findNote(db, actor.organizationId, input.id);
      if (!note) {
        return yield* refuse('not-found', 'This note does not exist.');
      }
      const now = new Date(yield* Clock.currentTimeMillis);
      return [RepoNotes.toChange(yield* RepoNotes.updateTitle(db, note, input.title, now))];
    }),
});
