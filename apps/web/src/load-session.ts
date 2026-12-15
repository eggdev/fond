import * as AuthTypes from '@repo/identity/types/auth';
import * as Auth from '@repo/identity/ui/auth';
import { Effect, Schema } from 'effect';
import { Command } from 'effect/ui';

/** Loads the signed-in BetterAuth session for the web shell header. */
export class LoadSession extends Command.Service<LoadSession>()('web/LoadSession', {
  success: Schema.Option(AuthTypes.AuthUser),
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Effect.map(Auth.AuthClient, (client) => () => client.getSession()),
  );
}
