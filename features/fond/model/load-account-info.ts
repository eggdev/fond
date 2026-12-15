import * as Messages from '@features/fond/model/fond-messages';
import * as Auth from '@repo/identity/ui/auth';
import { Effect } from 'effect';
import { Command } from 'effect/ui';

/** Loads the signed-in account and household sharing details in parallel via AuthClient. */
export class LoadAccountInfo extends Command.Service<LoadAccountInfo>()('fond/LoadAccountInfo', {
  args: {},
  success: Messages.FondMessage,
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      Auth.AuthClient,
      (client) => () =>
        Effect.all([client.getSession(), client.getHouseholdInfo()], {
          concurrency: 'unbounded',
        }).pipe(
          Effect.map(([user, household]) =>
            Messages.FondMessage.AccountLoaded({ user, household }),
          ),
        ),
    ),
  );
}
