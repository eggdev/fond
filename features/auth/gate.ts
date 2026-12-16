import { AppRoute } from '@repo/application/ui/routes';
import { Effect, Schema } from 'effect';
import { Command, Router } from 'effect/ui';

/** Opens the sign-in or sign-up screen through the auth feature's single gate. */
export class OpenAuth extends Command.Service<OpenAuth>()('auth/OpenAuth', {
  args: { mode: Schema.Literals(['sign-in', 'sign-up']) },
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Router.Router.pipe(
      Effect.map(
        (router) =>
          ({ mode }) =>
            router.push(mode === 'sign-up' ? AppRoute.SignUp() : AppRoute.SignIn()),
      ),
    ),
  );
}
