import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class PendingTransaction extends Query.StreamService<PendingTransaction>()(
  'sync/PendingTransaction',
  {
    args: { transactionId: Schema.String },
    success: Schema.Boolean,
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<PendingTransaction, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ transactionId }: { transactionId: string }) =>
      Client.pendingTransaction(transactionId),
    ),
  );
}
