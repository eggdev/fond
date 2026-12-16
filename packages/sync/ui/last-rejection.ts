import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class LastRejection extends Query.StreamService<LastRejection>()('sync/LastRejection', {
  success: Schema.UndefinedOr(
    Schema.Struct({
      transactionId: Schema.String,
      command: Schema.String,
      code: Schema.String,
      reason: Schema.String,
    }),
  ),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<LastRejection, never, ClientSync> = this.toLayer(
    Client.clientQuery(() => Client.lastRejection),
  );
}
