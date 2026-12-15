import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class HouseholdProfileIds extends Query.StreamService<HouseholdProfileIds>()(
  'fond/HouseholdProfileIds',
  {
    args: { spaceId: Schema.String },
    success: Schema.Array(Schema.String),
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<HouseholdProfileIds, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ spaceId }: { spaceId: string }) =>
      Client.recordIds(
        Contract.householdProfileRecord,
        { by: 'createdAt', direction: 'asc' },
        { field: 'spaceId', equals: spaceId },
      ),
    ),
  );
}
