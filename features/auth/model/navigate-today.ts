import { AppRoute } from '@repo/application/ui/routes';
import { Effect, Option } from 'effect';
import { Command, Router } from 'effect/ui';

/** Replaces the active auth screen with Today when mounted inside an active native Router stack. */
export class NavigateToday extends Command.Service<NavigateToday>()('auth/NavigateToday', {
  args: {},
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Effect.succeed(() =>
      Effect.gen(function* () {
        const maybeRouter = yield* Effect.serviceOption(Router.Router);
        if (Option.isSome(maybeRouter)) {
          yield* maybeRouter.value.replace(AppRoute.Today());
        }
      }),
    ),
  );
}
