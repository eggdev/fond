import * as Notes from '@repo/notes/contract/notes';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class SpaceNoteCount extends Query.StreamService<SpaceNoteCount>()('notes/SpaceNoteCount', {
  args: { spaceId: Schema.String },
  success: Schema.UndefinedOr(Schema.declare(Notes.spaceNoteCountRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<SpaceNoteCount, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ spaceId }: { spaceId: string }) =>
      Client.recordValue(Notes.spaceNoteCountRecord, spaceId),
    ),
  );
}
