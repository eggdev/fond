import * as Messages from '@features/fond/model/fond-messages';
import * as Auth from '@repo/identity/ui/auth';
import { Effect, Match, Schema } from 'effect';
import { Command } from 'effect/ui';

export const AccountAction = Schema.Union([
  Schema.Struct({ kind: Schema.Literal('sign-out') }),
  Schema.Struct({ kind: Schema.Literal('join-household'), inviteCode: Schema.String }),
]);

/** Runs sign-out and join-household account actions against the active AuthClient. */
export class RunAccountAction extends Command.Service<RunAccountAction>()('fond/RunAccountAction', {
  args: { action: AccountAction },
  success: Messages.FondMessage,
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      Auth.AuthClient,
      (client) =>
        ({ action }) =>
          Match.value(action).pipe(
            Match.discriminatorsExhaustive('kind')({
              'sign-out': () =>
                Effect.as(client.signOut(), Messages.FondMessage.AccountSignedOut()),
              'join-household': ({ inviteCode }) =>
                Effect.map(client.joinHousehold(inviteCode), (result) =>
                  result.ok
                    ? Messages.FondMessage.AccountJoinSucceeded({
                        organizationId: result.organizationId,
                      })
                    : Messages.FondMessage.AccountJoinFailed({ error: result.message }),
                ),
            }),
          ),
    ),
  );
}
