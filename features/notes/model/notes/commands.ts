import * as Notes from '@repo/notes/contract/notes';
import * as Rows from '@repo/notes/ui/note-rows';
import * as Client from '@repo/sync/ui/client';
import { Effect, Match, Schema } from 'effect';
import { Command } from 'effect/ui';

export class WriteNote extends Command.Service<WriteNote>()('notes/WriteNote', {
  args: { spaceId: Schema.String, actorKey: Schema.String, change: Rows.Change },
  mode: 'concurrent',
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) =>
        ({ spaceId, actorKey, change }) =>
          Effect.sync(() => {
            const allowed = () => actorKey === pool.actorKey() && Rows.canReadSpace(pool, spaceId);
            if (!allowed()) {
              return;
            }
            const transactionId = Match.value(change).pipe(
              Match.discriminatorsExhaustive('kind')({
                new: ({ title }) => pool.run(Notes.createNote, { spaceId, title }),

                edit: ({ id, title }) => pool.run(Notes.renameNote, { id, title }),

                delete: ({ id }) => pool.run(Notes.deleteNote, { id }),
              }),
            );
            pool.keepForRetry(transactionId, { transactionId, spaceId, actorKey, change }, allowed);
          }),
    ),
  );
}
