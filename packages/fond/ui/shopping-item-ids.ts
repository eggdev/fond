import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class ShoppingItemIds extends Query.StreamService<ShoppingItemIds>()(
  'fond/ShoppingItemIds',
  {
    args: { spaceId: Schema.String },
    success: Schema.Array(Schema.String),
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<ShoppingItemIds, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ spaceId }: { spaceId: string }) =>
      Client.recordIds(
        Contract.shoppingListItemRecord,
        { by: 'createdAt', direction: 'desc' },
        { field: 'spaceId', equals: spaceId },
      ),
    ),
  );
}
