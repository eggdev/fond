import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class MealVoteById extends Query.StreamService<MealVoteById>()('fond/MealVoteById', {
  args: { id: Schema.String },
  success: Schema.UndefinedOr(Schema.declare(Contract.mealVoteRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<MealVoteById, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ id }: { id: string }) => Client.recordValue(Contract.mealVoteRecord, id)),
  );
}
