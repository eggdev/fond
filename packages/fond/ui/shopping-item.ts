import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class ShoppingItemById extends Query.StreamService<ShoppingItemById>()(
  'fond/ShoppingItemById',
  {
    args: { id: Schema.String },
    success: Schema.UndefinedOr(Schema.declare(Contract.shoppingListItemRecord.is)),
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<ShoppingItemById, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ id }: { id: string }) =>
      Client.recordValue(Contract.shoppingListItemRecord, id),
    ),
  );
}
