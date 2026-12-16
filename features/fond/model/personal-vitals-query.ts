import * as PersonalContract from '@repo/fond/contract/personal';
import type { PersonalDailyVitals } from '@repo/fond/contract/personal';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

/** Reactive stream of private daily vitals for the signed-in user. */
export class PersonalVitalsQuery extends Query.StreamService<PersonalVitalsQuery>()(
  'fond/PersonalVitalsQuery',
  {
    args: { userId: Schema.String },
    success: Schema.Array(Schema.declare(PersonalContract.personalDailyVitalsRecord.is)),
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<PersonalVitalsQuery, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ userId }: { userId: string }) => {
      if (!userId) {
        const empty: ReadonlyArray<PersonalDailyVitals> = [];
        return Stream.make(empty);
      }
      return Stream.unwrap(
        Client.ClientSync.pipe(
          Effect.map((pool) =>
            Client.watchSnapshot(
              () =>
                pool
                  .ids(
                    PersonalContract.personalDailyVitalsRecord,
                    { by: 'date', direction: 'desc' },
                    { field: 'userId', equals: userId },
                  )
                  .map((id) => pool.get(PersonalContract.personalDailyVitalsRecord, id))
                  .filter((row): row is PersonalDailyVitals => row !== undefined),
              (changed) => pool.watchModel(PersonalContract.personalDailyVitalsRecord, changed),
            ),
          ),
        ),
      );
    }),
  );
}
