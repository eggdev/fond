import * as PersonalContract from '@repo/fond/contract/personal';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class PersonalWorkoutById extends Query.StreamService<PersonalWorkoutById>()(
  'fond/PersonalWorkoutById',
  {
    args: { id: Schema.String },
    success: Schema.UndefinedOr(Schema.declare(PersonalContract.personalWorkoutSessionRecord.is)),
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<PersonalWorkoutById, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ id }: { id: string }) =>
      Client.recordValue(PersonalContract.personalWorkoutSessionRecord, id),
    ),
  );
}
