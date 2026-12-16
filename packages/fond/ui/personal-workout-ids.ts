import * as PersonalContract from '@repo/fond/contract/personal';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class PersonalWorkoutIds extends Query.StreamService<PersonalWorkoutIds>()(
  'fond/PersonalWorkoutIds',
  {
    args: { userId: Schema.String },
    success: Schema.Array(Schema.String),
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<PersonalWorkoutIds, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ userId }: { userId: string }) =>
      Client.recordIds(
        PersonalContract.personalWorkoutSessionRecord,
        { by: 'date', direction: 'desc' },
        { field: 'userId', equals: userId },
      ),
    ),
  );
}
