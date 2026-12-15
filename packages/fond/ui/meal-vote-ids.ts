import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class MealVoteIds extends Query.StreamService<MealVoteIds>()('fond/MealVoteIds', {
  args: { spaceId: Schema.String },
  success: Schema.Array(Schema.String),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<MealVoteIds, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ spaceId }: { spaceId: string }) =>
      Client.recordIds(
        Contract.mealVoteRecord,
        { by: 'updatedAt', direction: 'desc' },
        { field: 'spaceId', equals: spaceId },
      ),
    ),
  );
}
