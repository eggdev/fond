import * as Contract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

/** Loads the six Fond sync groups for a household space on screen mount. */
export class LoadFondGroups extends Command.Service<LoadFondGroups>()('fond/LoadFondGroups', {
  args: { spaceId: Schema.String },
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) =>
        ({ spaceId }) =>
          Effect.all(
            [
              Client.loadGroup(Contract.pantryOf, spaceId),
              Client.loadGroup(Contract.profilesOf, spaceId),
              Client.loadGroup(Contract.checkinsOf, spaceId),
              Client.loadGroup(Contract.mealVotesOf, spaceId),
              Client.loadGroup(Contract.mealLogsOf, spaceId),
              Client.loadGroup(Contract.shoppingListOf, spaceId),
            ],
            { concurrency: 'unbounded' },
          ).pipe(Effect.provideService(Client.ClientSync, pool), Effect.ignore),
    ),
  );
}
