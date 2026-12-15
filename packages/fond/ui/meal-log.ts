import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class MealLogById extends Query.StreamService<MealLogById>()('fond/MealLogById', {
  args: { id: Schema.String },
  success: Schema.UndefinedOr(Schema.declare(Contract.mealLogRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<MealLogById, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ id }: { id: string }) => Client.recordValue(Contract.mealLogRecord, id)),
  );
}
