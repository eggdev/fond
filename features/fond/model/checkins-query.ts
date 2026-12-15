import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

/** Reactive stream of daily check-ins in a household space. */
export class CheckinsQuery extends Query.StreamService<CheckinsQuery>()('fond/CheckinsQuery', {
  args: { spaceId: Schema.String },
  success: Schema.Array(Schema.declare(Contract.dailyCheckinRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<CheckinsQuery, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ spaceId }: { spaceId: string }) =>
      Stream.unwrap(
        Client.ClientSync.pipe(
          Effect.map((pool) =>
            Client.watchSnapshot(
              () =>
                pool
                  .ids(
                    Contract.dailyCheckinRecord,
                    { by: 'date', direction: 'desc' },
                    { field: 'spaceId', equals: spaceId },
                  )
                  .map((id) => pool.get(Contract.dailyCheckinRecord, id))
                  .filter((row): row is Contract.DailyCheckin => row !== undefined),
              (changed) => pool.watchModel(Contract.dailyCheckinRecord, changed),
            ),
          ),
        ),
      ),
    ),
  );
}
