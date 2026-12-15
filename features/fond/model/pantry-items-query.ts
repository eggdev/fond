import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

/** Reactive stream of all pantry lots in a household space. */
export class PantryItemsQuery extends Query.StreamService<PantryItemsQuery>()(
  'fond/PantryItemsQuery',
  {
    args: { spaceId: Schema.String },
    success: Schema.Array(Schema.declare(Contract.pantryItemRecord.is)),
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<PantryItemsQuery, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ spaceId }: { spaceId: string }) =>
      Stream.unwrap(
        Client.ClientSync.pipe(
          Effect.map((pool) =>
            Client.watchSnapshot(
              () =>
                pool
                  .ids(
                    Contract.pantryItemRecord,
                    { by: 'createdAt', direction: 'desc' },
                    { field: 'spaceId', equals: spaceId },
                  )
                  .map((id) => pool.get(Contract.pantryItemRecord, id))
                  .filter((row): row is Contract.PantryItem => row !== undefined),
              (changed) => pool.watchModel(Contract.pantryItemRecord, changed),
            ),
          ),
        ),
      ),
    ),
  );
}
