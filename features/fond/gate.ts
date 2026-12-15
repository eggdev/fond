import * as Access from '@repo/access/contract/access';
import { AppRoute } from '@repo/application/ui/routes';
import * as FondContract from '@repo/fond/contract/fond';
import * as Client from '@repo/sync/ui/client';
import { Effect } from 'effect';
import { Command, Router } from 'effect/ui';

/** Loads the household sync groups before navigating to the Fond workspace. */
export class OpenFond extends Command.Service<OpenFond>()('fond/OpenFond', {
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pool = yield* Client.ClientSync;
      const router = yield* Router.Router;
      const spaceId = Access.generalSpaceId;

      return () =>
        Effect.all(
          [
            Client.loadGroup(FondContract.pantryOf, spaceId),
            Client.loadGroup(FondContract.profilesOf, spaceId),
            Client.loadGroup(FondContract.checkinsOf, spaceId),
            Client.loadGroup(FondContract.mealVotesOf, spaceId),
          ],
          { concurrency: 'unbounded' },
        ).pipe(
          Effect.provideService(Client.ClientSync, pool),
          Effect.andThen(() => router.push(AppRoute.Fond())),
        );
    }),
  );
}
