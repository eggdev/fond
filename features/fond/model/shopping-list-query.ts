import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

/** Reactive stream of household shopping list items, unchecked first then newest first. */
export class ShoppingListQuery extends Query.StreamService<ShoppingListQuery>()(
  'fond/ShoppingListQuery',
  {
    args: { spaceId: Schema.String },
    success: Schema.Array(Schema.declare(Contract.shoppingListItemRecord.is)),
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<ShoppingListQuery, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ spaceId }: { spaceId: string }) =>
      Stream.unwrap(
        Client.ClientSync.pipe(
          Effect.map((pool) =>
            Client.watchSnapshot(
              () =>
                pool
                  .ids(
                    Contract.shoppingListItemRecord,
                    { by: 'createdAt', direction: 'desc' },
                    { field: 'spaceId', equals: spaceId },
                  )
                  .map((id) => pool.get(Contract.shoppingListItemRecord, id))
                  .filter((row): row is Contract.ShoppingListItem => row !== undefined)
                  .toSorted((left, right) => {
                    if (left.checked !== right.checked) {
                      return left.checked ? 1 : -1;
                    }
                    return right.createdAt.localeCompare(left.createdAt);
                  }),
              (changed) => pool.watchModel(Contract.shoppingListItemRecord, changed),
            ),
          ),
        ),
      ),
    ),
  );
}
