import * as Contract from '@repo/fond/contract/fond';
import * as PersonalContract from '@repo/fond/contract/personal';
import * as Client from '@repo/sync/ui/client';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

/** Loads household and optional user-private Fond sync groups. */
export class LoadFondGroups extends Command.Service<LoadFondGroups>()('fond/LoadFondGroups', {
  args: { spaceId: Schema.String, userId: Schema.optional(Schema.String) },
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Effect.map(Client.ClientSync, (pool) => ({ spaceId, userId }) => {
      const spaceLoads = [
        Client.loadGroup(Contract.pantryOf, spaceId),
        Client.loadGroup(Contract.profilesOf, spaceId),
        Client.loadGroup(Contract.checkinsOf, spaceId),
        Client.loadGroup(Contract.mealVotesOf, spaceId),
        Client.loadGroup(Contract.mealLogsOf, spaceId),
        Client.loadGroup(Contract.shoppingListOf, spaceId),
        Client.loadGroup(PersonalContract.mealPlanOf, spaceId),
      ];
      const userLoads =
        userId !== undefined && userId.length > 0
          ? [
              Client.loadGroup(PersonalContract.personalVitalsOf, userId).pipe(Effect.ignore),
              Client.loadGroup(PersonalContract.personalWorkoutsOf, userId).pipe(Effect.ignore),
            ]
          : [];
      return Effect.all([...spaceLoads, ...userLoads], { concurrency: 'unbounded' }).pipe(
        Effect.provideService(Client.ClientSync, pool),
        Effect.ignore,
      );
    }),
  );
}
