import * as IdentityTypes from '@repo/identity/types/auth';
import * as IdentityAuth from '@repo/identity/ui/auth';
import { Effect, Option, Schema } from 'effect';
import { Command } from 'effect/ui';

export const SessionCheckPayload = Schema.Struct({
  signedInUser: Schema.NullOr(IdentityTypes.AuthUser),
  authRequired: Schema.Boolean,
});
export type SessionCheckPayload = typeof SessionCheckPayload.Type;

export class SessionCommand extends Command.Service<SessionCommand>()('identity/SessionCommand', {
  args: { action: Schema.Literals(['check', 'restart']) },
  success: SessionCheckPayload,
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Effect.map(IdentityAuth.AuthClient, (authClient) => ({ action }) => {
      if (action === 'restart') {
        const restart = authClient.restartSync ? authClient.restartSync() : Effect.void;
        return Effect.as(restart, { signedInUser: null, authRequired: false });
      }
      if (authClient.getSessionState) {
        return Effect.map(authClient.getSessionState(), ({ user, authRequired }) => ({
          signedInUser: Option.getOrNull(user),
          authRequired,
        }));
      }
      return Effect.map(authClient.getSession(), (user) => ({
        signedInUser: Option.getOrNull(user),
        authRequired: false,
      }));
    }),
  );
}
