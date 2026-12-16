import * as PersonalContract from '@repo/fond/contract/personal';
import type { PersonalWorkoutSession } from '@repo/fond/contract/personal';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

/** Reactive stream of private completed workout sessions for the signed-in user. */
export class PersonalWorkoutsQuery extends Query.StreamService<PersonalWorkoutsQuery>()(
  'fond/PersonalWorkoutsQuery',
  {
    args: { userId: Schema.String },
    success: Schema.Array(Schema.declare(PersonalContract.personalWorkoutSessionRecord.is)),
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<PersonalWorkoutsQuery, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ userId }: { userId: string }) => {
      if (!userId) {
        const empty: ReadonlyArray<PersonalWorkoutSession> = [];
        return Stream.make(empty);
      }
      return Stream.unwrap(
        Client.ClientSync.pipe(
          Effect.map((pool) =>
            Client.watchSnapshot(
              () =>
                pool
                  .ids(
                    PersonalContract.personalWorkoutSessionRecord,
                    { by: 'date', direction: 'desc' },
                    { field: 'userId', equals: userId },
                  )
                  .map((id) => pool.get(PersonalContract.personalWorkoutSessionRecord, id))
                  .filter((row): row is PersonalWorkoutSession => row !== undefined),
              (changed) => pool.watchModel(PersonalContract.personalWorkoutSessionRecord, changed),
            ),
          ),
        ),
      );
    }),
  );
}
