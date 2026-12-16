import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Effect, Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

/** The queue outlives each screen. Every mutation recomputes the pool, including an account reset. */
export class PendingCount extends Query.StreamService<PendingCount>()('sync/PendingCount', {
  success: Schema.Number,
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<PendingCount, never, ClientSync> = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) => () => Client.watchSnapshot(pool.pendingCount, pool.onChange),
    ),
  );
}
