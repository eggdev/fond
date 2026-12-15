import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class HouseholdProfileById extends Query.StreamService<HouseholdProfileById>()(
  'fond/HouseholdProfileById',
  {
    args: { id: Schema.String },
    success: Schema.UndefinedOr(Schema.declare(Contract.householdProfileRecord.is)),
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer: Layer.Layer<HouseholdProfileById, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ id }: { id: string }) =>
      Client.recordValue(Contract.householdProfileRecord, id),
    ),
  );
}
