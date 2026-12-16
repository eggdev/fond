import * as Client from '@repo/sync/ui/client';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

/** Dismiss only the refusal the person retried or explicitly abandoned. */
export class DismissRefusal extends Command.Service<DismissRefusal>()('notes/DismissRefusal', {
  args: { transactionId: Schema.String },
  mode: 'concurrent',
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) =>
        ({ transactionId }) =>
          Effect.sync(() => pool.dismissRefusal(transactionId)),
    ),
  );
}
