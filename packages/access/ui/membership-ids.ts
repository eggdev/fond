import * as Access from '@repo/access/contract/access';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class MembershipIds extends Query.StreamService<MembershipIds>()('access/MembershipIds', {
  args: { spaceId: Schema.String },
  success: Schema.Array(Schema.String),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<MembershipIds, never, ClientSync> = this.toLayer(
    Client.clientQuery(({ spaceId }: { spaceId: string }) =>
      Client.recordIds(Access.membershipRecord, undefined, { field: 'spaceId', equals: spaceId }),
    ),
  );
}
