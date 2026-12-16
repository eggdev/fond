import * as Crud from '@repo/notes/contract/crud';
import { countNotes } from '@repo/notes/jobs/count-notes';
import * as Notes from '@repo/notes/repo/notes';
import type { SqlDatabase } from '@repo/sync/service/database';
import * as Jobs from '@repo/sync/service/jobs';
import { Clock, Effect } from 'effect';

export function addNote(
  db: SqlDatabase,
  note: {
    readonly id: string;
    readonly organizationId: string;
    readonly spaceId: string;
    readonly title: string;
  },
) {
  return Effect.gen(function* () {
    const now = new Date(yield* Clock.currentTimeMillis);
    const row = yield* Notes.insertNote(
      db,
      Notes.toRow(
        Crud.createdNote(undefined, note.id, note.spaceId, note.title, now.toISOString()),
        note.organizationId,
      ),
    );
    // Enqueue the count job inside this transaction so screens never count notes themselves.
    const outbox = yield* Jobs.Outbox;
    yield* outbox.enqueue(
      db,
      countNotes,
      { spaceId: row.spaceId },
      { id: `notes/count:${row.id}`, organizationId: row.organizationId },
    );

    return Notes.toChange(row);
  });
}
