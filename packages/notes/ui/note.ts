import * as Crud from '@repo/notes/contract/crud';
import * as Notes from '@repo/notes/contract/notes';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema, Stream } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class Note extends Query.StreamService<Note>()('notes/Note', {
  args: { id: Schema.String },
  success: Schema.UndefinedOr(Schema.declare(Notes.noteRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<Note, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ id }: { id: string }) =>
      Client.recordValue(Notes.noteRecord, id).pipe(Stream.map((note) => Crud.readNote(note, id))),
    ),
  );
}
