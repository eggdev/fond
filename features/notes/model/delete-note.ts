import * as Notes from '@repo/notes/contract/notes';
import * as Client from '@repo/sync/ui/client';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

export class DeleteNote extends Command.Service<DeleteNote>()('notes/DeleteNote', {
  args: { id: Schema.String },
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) => (input) => Effect.sync(() => pool.run(Notes.deleteNote, input)),
    ),
  );
}
