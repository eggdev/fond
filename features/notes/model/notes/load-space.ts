import * as Notes from '@repo/notes/contract/notes';
import * as Client from '@repo/sync/ui/client';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

export class LoadSpace extends Command.Service<LoadSpace>()('notes/LoadSpace', {
  args: { spaceId: Schema.String },
  success: Schema.Boolean,
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) =>
        ({ spaceId }) =>
          Client.loadGroup(Notes.notesOf, spaceId).pipe(
            Effect.provideService(Client.ClientSync, pool),
          ),
    ),
  );
}
