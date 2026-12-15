import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class PantryItemById extends Query.StreamService<PantryItemById>()('fond/PantryItemById', {
  args: { id: Schema.String },
  success: Schema.UndefinedOr(Schema.declare(Contract.pantryItemRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<PantryItemById, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ id }: { id: string }) =>
      Client.recordValue(Contract.pantryItemRecord, id),
    ),
  );
}
