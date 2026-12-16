import { Schema } from 'effect';
import { Route } from 'effect/ui';

export const AppRoute = Route.union({
  Workout: Route.make('/workout'),
  Home: Route.make('/'),
  Gallery: Route.make('/gallery'),
  GalleryDemo: Route.make('/gallery/:name', { params: { name: Schema.String } }),
  SignIn: Route.make('/sign-in'),
  SignUp: Route.make('/sign-up'),
  NotFound: Route.make('/*'),
});
