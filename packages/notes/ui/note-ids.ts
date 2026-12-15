import * as Notes from '@repo/notes/contract/notes';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class NoteIds extends Query.StreamService<NoteIds>()('notes/NoteIds', {
  args: { spaceId: Schema.String },
  success: Schema.Array(Schema.String),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<NoteIds, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ spaceId }: { spaceId: string }) =>
      Client.recordIds(
        Notes.noteRecord,
        { by: 'createdAt', direction: 'desc' },
        { field: 'spaceId', equals: spaceId },
      ),
    ),
  );
}
