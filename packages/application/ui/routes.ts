import { Schema } from 'effect';
import { Route } from 'effect/ui';

export const AppRoute = Route.union({
  Today: Route.make('/today'),
  Pantry: Route.make('/pantry'),
  Meals: Route.make('/meals'),
  Train: Route.make('/train'),
  Account: Route.make('/account'),
  Fond: Route.make('/fond'),
  Home: Route.make('/'),
  Gallery: Route.make('/gallery'),
  GalleryDemo: Route.make('/gallery/:name', { params: { name: Schema.String } }),
  Notes: Route.make('/notes', { search: { space: Schema.optional(Schema.String) } }),
  SignIn: Route.make('/sign-in'),
  SignUp: Route.make('/sign-up'),
  NotFound: Route.make('/*'),
});
