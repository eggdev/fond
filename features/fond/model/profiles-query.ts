import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

/** Reactive stream of all household member profiles in a space. */
export class ProfilesQuery extends Query.StreamService<ProfilesQuery>()('fond/ProfilesQuery', {
  args: { spaceId: Schema.String },
  success: Schema.Array(Schema.declare(Contract.householdProfileRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<ProfilesQuery, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ spaceId }: { spaceId: string }) =>
      Stream.unwrap(
        Client.ClientSync.pipe(
          Effect.map((pool) =>
            Client.watchSnapshot(
              () =>
                pool
                  .ids(
                    Contract.householdProfileRecord,
                    { by: 'createdAt', direction: 'asc' },
                    { field: 'spaceId', equals: spaceId },
                  )
                  .map((id) => pool.get(Contract.householdProfileRecord, id))
                  .filter((row): row is Contract.HouseholdProfile => row !== undefined),
              (changed) => pool.watchModel(Contract.householdProfileRecord, changed),
            ),
          ),
        ),
      ),
    ),
  );
}
