import * as Access from '@repo/access/contract/access';
import { AppRoute } from '@repo/application/ui/routes';
import * as Notes from '@repo/notes/contract/notes';
import * as Client from '@repo/sync/ui/client';
import { Effect, Schema } from 'effect';
import { Command, Router } from 'effect/ui';

/** The feature gate loads the chosen group before the router draws its screen. */
export class OpenNotes extends Command.Service<OpenNotes>()('notes/OpenNotes', {
  args: { spaceId: Schema.String },
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pool = yield* Client.ClientSync;
      const router = yield* Router.Router;
      return ({ spaceId }) => {
        const space = spaceId || Access.generalSpaceId;
        return Client.loadGroup(Notes.notesOf, space).pipe(
          Effect.provideService(Client.ClientSync, pool),
          Effect.andThen(() => router.push(AppRoute.Notes({ search: { space } }))),
        );
      };
    }),
  );
}

/** The address of a space's notes, for a link that opens it. */
export const notesHref = (spaceId: string) =>
  AppRoute.Notes.href({ search: { space: spaceId || Access.generalSpaceId } });
