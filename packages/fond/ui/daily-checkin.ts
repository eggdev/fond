import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class DailyCheckinById extends Query.StreamService<DailyCheckinById>()(
  'fond/DailyCheckinById',
  {
    args: { id: Schema.String },
    success: Schema.UndefinedOr(Schema.declare(Contract.dailyCheckinRecord.is)),
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<DailyCheckinById, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ id }: { id: string }) =>
      Client.recordValue(Contract.dailyCheckinRecord, id),
    ),
  );
}
