import * as PersonalContract from '@repo/fond/contract/personal';
import type { MealPlanSlot } from '@repo/fond/contract/personal';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

/** Reactive stream of household weekly meal plan slots for a space. */
export class MealPlanQuery extends Query.StreamService<MealPlanQuery>()('fond/MealPlanQuery', {
  args: { spaceId: Schema.String },
  success: Schema.Array(Schema.declare(PersonalContract.mealPlanSlotRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<MealPlanQuery, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ spaceId }: { spaceId: string }) =>
      Stream.unwrap(
        Client.ClientSync.pipe(
          Effect.map((pool) =>
            Client.watchSnapshot(
              () =>
                pool
                  .ids(
                    PersonalContract.mealPlanSlotRecord,
                    { by: 'updatedAt', direction: 'desc' },
                    { field: 'spaceId', equals: spaceId },
                  )
                  .map((id) => pool.get(PersonalContract.mealPlanSlotRecord, id))
                  .filter((row): row is MealPlanSlot => row !== undefined),
              (changed) => pool.watchModel(PersonalContract.mealPlanSlotRecord, changed),
            ),
          ),
        ),
      ),
    ),
  );
}
