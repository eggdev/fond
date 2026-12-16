import { AppRoute } from '@repo/application/ui/routes';
import { Effect } from 'effect';
import { Command, Router } from 'effect/ui';

/** The one entry into the workout feature. Load required data here before navigating. */
export class OpenWorkout extends Command.Service<OpenWorkout>()('workout/OpenWorkout', {}) {
  static readonly layer = this.toLayer(
    Router.Router.pipe(Effect.map((router) => () => router.push(AppRoute.Workout()))),
  );
}
