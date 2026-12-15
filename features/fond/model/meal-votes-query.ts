import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

/** Reactive stream of weekly meal ballot votes in a household space. */
export class MealVotesQuery extends Query.StreamService<MealVotesQuery>()('fond/MealVotesQuery', {
  args: { spaceId: Schema.String },
  success: Schema.Array(Schema.declare(Contract.mealVoteRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<MealVotesQuery, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ spaceId }: { spaceId: string }) =>
      Stream.unwrap(
        Client.ClientSync.pipe(
          Effect.map((pool) =>
            Client.watchSnapshot(
              () =>
                pool
                  .ids(
                    Contract.mealVoteRecord,
                    { by: 'updatedAt', direction: 'desc' },
                    { field: 'spaceId', equals: spaceId },
                  )
                  .map((id) => pool.get(Contract.mealVoteRecord, id))
                  .filter((row): row is Contract.MealVote => row !== undefined),
              (changed) => pool.watchModel(Contract.mealVoteRecord, changed),
            ),
          ),
        ),
      ),
    ),
  );
}
