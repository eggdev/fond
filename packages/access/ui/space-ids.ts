import * as Access from '@repo/access/contract/access';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class SpaceIds extends Query.StreamService<SpaceIds>()('access/SpaceIds', {
  success: Schema.Array(Schema.String),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<SpaceIds, never, ClientSync> = this.toLayer(
    Client.clientQuery(() =>
      Client.recordIds(Access.spaceRecord, { by: 'name', direction: 'asc' }),
    ),
  );
}
