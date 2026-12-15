import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class DailyCheckinIds extends Query.StreamService<DailyCheckinIds>()(
  'fond/DailyCheckinIds',
  {
    args: { spaceId: Schema.String },
    success: Schema.Array(Schema.String),
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<DailyCheckinIds, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ spaceId }: { spaceId: string }) =>
      Client.recordIds(
        Contract.dailyCheckinRecord,
        { by: 'date', direction: 'desc' },
        { field: 'spaceId', equals: spaceId },
      ),
    ),
  );
}
