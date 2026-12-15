import * as Access from '@repo/access/contract/access';
import * as Crud from '@repo/notes/contract/crud';
import * as Notes from '@repo/notes/contract/notes';
import { countNotes } from '@repo/notes/jobs/count-notes';
import * as RepoNotes from '@repo/notes/repo/notes';
import { serverChange } from '@repo/sync/commands/server-change.server';
import * as Change from '@repo/sync/contract/change';
import * as Jobs from '@repo/sync/service/jobs';
import { Effect } from 'effect';

export const deleteNoteServer = serverChange(Notes.deleteNote, {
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
      if (Crud.deletedNote(RepoNotes.toRecord(note), input.id) !== undefined) {
        return yield* refuse('not-found', 'This note does not exist.');
      }
      const removed = yield* RepoNotes.removeNote(db, note);
      const outbox = yield* Jobs.Outbox;
      yield* outbox.enqueue(
        db,
        countNotes,
        { spaceId: removed.spaceId },
        {
          id: `notes/count-delete:${removed.id}:${input.at}`,
          organizationId: actor.organizationId,
        },
      );
      return [
        Change.deleteChange(Notes.noteRecord, RepoNotes.toRecord(removed), {
          organizationId: actor.organizationId,
        }),
      ];
    }),
});
