import * as PersonalContract from '@repo/fond/contract/personal';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class MealPlanSlotById extends Query.StreamService<MealPlanSlotById>()(
  'fond/MealPlanSlotById',
  {
    args: { id: Schema.String },
    success: Schema.UndefinedOr(Schema.declare(PersonalContract.mealPlanSlotRecord.is)),
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<MealPlanSlotById, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ id }: { id: string }) =>
      Client.recordValue(PersonalContract.mealPlanSlotRecord, id),
    ),
  );
}
