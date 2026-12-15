import * as Access from '@repo/access/contract/access';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class Space extends Query.StreamService<Space>()('access/Space', {
  args: { id: Schema.String },
  success: Schema.UndefinedOr(Schema.declare(Access.spaceRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<Space, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ id }: { id: string }) => Client.recordValue(Access.spaceRecord, id)),
  );
}
