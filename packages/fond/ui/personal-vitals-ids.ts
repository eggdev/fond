import * as PersonalContract from '@repo/fond/contract/personal';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class PersonalVitalsIds extends Query.StreamService<PersonalVitalsIds>()(
  'fond/PersonalVitalsIds',
  {
    args: { userId: Schema.String },
    success: Schema.Array(Schema.String),
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<PersonalVitalsIds, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ userId }: { userId: string }) =>
      Client.recordIds(
        PersonalContract.personalDailyVitalsRecord,
        { by: 'date', direction: 'desc' },
        { field: 'userId', equals: userId },
      ),
    ),
  );
}
