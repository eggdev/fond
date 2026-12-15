import * as Notes from '@repo/notes/contract/notes';
import * as SpaceNoteCount from '@repo/notes/repo/space-note-count';
import * as Jobs from '@repo/sync/service/jobs';
import { Clock, Effect } from 'effect';

export const countNotes = Jobs.defineJob(
  Notes.countNotesJob,
  ({ spaceId }, { organizationId, commit }) =>
    Effect.gen(function* () {
      if (organizationId === null) {
        return;
      }

      yield* commit((db) =>
        Effect.gen(function* () {
          const noteCount = yield* SpaceNoteCount.countNotesIn(db, organizationId, spaceId);
          const now = new Date(yield* Clock.currentTimeMillis);
          const row = yield* SpaceNoteCount.saveCount(db, {
            organizationId,
            spaceId,
            noteCount,
            updatedAt: now,
          });

          return [SpaceNoteCount.toCountChange(row)];
        }),
      );
    }),
);
