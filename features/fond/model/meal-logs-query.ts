import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

/** Reactive stream of logged meals in a household space, newest first. */
export class MealLogsQuery extends Query.StreamService<MealLogsQuery>()('fond/MealLogsQuery', {
  args: { spaceId: Schema.String },
  success: Schema.Array(Schema.declare(Contract.mealLogRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<MealLogsQuery, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ spaceId }: { spaceId: string }) =>
      Stream.unwrap(
        Client.ClientSync.pipe(
          Effect.map((pool) =>
            Client.watchSnapshot(
              () =>
                pool
                  .ids(
                    Contract.mealLogRecord,
                    { by: 'createdAt', direction: 'desc' },
                    { field: 'spaceId', equals: spaceId },
                  )
                  .map((id) => pool.get(Contract.mealLogRecord, id))
                  .filter((row): row is Contract.MealLog => row !== undefined),
              (changed) => pool.watchModel(Contract.mealLogRecord, changed),
            ),
          ),
        ),
      ),
    ),
  );
}
