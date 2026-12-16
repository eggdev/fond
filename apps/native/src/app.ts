import { Stack, StackSwipe, StackTransition } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as NativeRouter from '@effect/ui-native/NativeRouter';
import { AuthScreen } from '@features/auth/native/pages';
import { WorkoutScreen } from '@features/workout/native/workout-screen';
import { AppRoute } from '@repo/application/ui/routes';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { heading } from '@repo/design-system/ui/native/heading';
import { screen } from '@repo/design-system/ui/native/screen';
import { text } from '@repo/design-system/ui/native/text';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Auth from '@repo/identity/ui/auth';
import { Reports } from '@repo/sync/ui/reports';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Router, RouterStack, UiSchema } from 'effect/ui';

import { Gallery } from '@/src/gallery';

const destinations: ReadonlyArray<{ label: string; href: string }> = [];

const NavigationMessage = UiSchema.TaggedEnum({
  ClickedBack: {},
  ClickedDestination: { href: Schema.String },
});
class Navigate extends Command.Service<Navigate>()('Navigate', {
  args: { href: Schema.optional(Schema.String) },
}) {
  static readonly layer = this.toLayer(
    Router.Router.pipe(
      Effect.map(
        (router) =>
          ({ href }) =>
            href === undefined ? router.back : router.navigate(href).pipe(Effect.asVoid),
      ),
    ),
  );
}
/** The app header, in the page's theme. It shows Back while the stack can go back. */
const Navigation = Native.component({
  name: 'Navigation',
  props: Schema.Struct({
    canGoBack: Schema.Boolean,
    alert: Schema.optional(Schema.String),
  }),
  model: Schema.Null,
  message: NavigationMessage,
  reads: Theme.nativeThemeReads,
})
  .make({
    init: () => null,
    update: {
      ClickedDestination: ($, { href }) => $.run(Navigate.make({ href })),
      ClickedBack: ($) => $.run(Navigate.make({})),
    },
    view: (h) =>
      Theme.header(h).children(
        h.props.alert !== undefined &&
          h.view
            .style({ paddingHorizontal: NativeTokens.nativeMetrics.spacing * 4 })
            .children(text(h).prop('role', 'alert').children(h.props.alert)),
        h.props.canGoBack &&
          button(h, {
            label: 'Back',
            variant: 'ghost',
            onPress: NavigationMessage.ClickedBack(),
          }).style({
            alignSelf: 'flex-start',
          }),
        !h.props.canGoBack &&
          destinations.length > 0 &&
          h.scroll
            .prop('horizontal', true)
            .style({ flexGrow: 0 })
            .children(
              destinations.map(({ label, href }) =>
                button(h, {
                  label,
                  variant: 'ghost',
                  onPress: NavigationMessage.ClickedDestination({ href }),
                })
                  .prop('accessibilityRole', 'link')
                  .key(href),
              ),
            ),
      ),
  })
  .pipe(Component.provide(Navigate.layer));

const NativeAuthScreen = AuthScreen.pipe(Component.provide(Auth.AuthClientNoop));
const NativeWorkoutScreen = WorkoutScreen.pipe(Component.provide(WorkoutApi.WorkoutApiNoop));

const NotFoundMessage = UiSchema.TaggedEnum({ ClickedHome: {} });
const NotFound = Native.component({
  name: 'NotFound',
  model: Schema.Null,
  message: NotFoundMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {
    ClickedHome: ($) => $.run(Router.push(AppRoute, AppRoute.Home()).pipe(Command.asNoop)),
  },
  view: (h) =>
    screen(h).children(
      h.view
        .style({
          padding: NativeTokens.nativeMetrics.spacing * 8,
          gap: NativeTokens.nativeMetrics.spacing * 4,
          alignItems: 'flex-start',
        })
        .children(
          heading(h).children('Page not found'),
          button(h, {
            label: 'Go home',
            variant: 'primary',
            onPress: NotFoundMessage.ClickedHome(),
          }).prop('accessibilityRole', 'link'),
        ),
    ),
});

const Message = UiSchema.TaggedEnum({
  Navigated: { navigation: RouterStack.Navigation(AppRoute) },
});
export const App = Native.component({
  name: 'App',
  queries: { reports: { query: Reports, args: () => ({}) } },
  props: Schema.Struct({
    stack: RouterStack.Stack(AppRoute),
  }),
  model: RouterStack.Stack(AppRoute),
  message: Message,
})
  .make({
    init: ($) => $.props.stack,
    update: {
      Navigated: ($, { navigation }) => $.set(RouterStack.follow(AppRoute, $.model, navigation)),
    },
    subscriptions: ({ model }) => [
      RouterStack.subscription(AppRoute, model, (navigation) => Message.Navigated({ navigation })),
    ],
    view: (h, stack) =>
      Theme.NativeThemeProvider(h, {
        view: () =>
          h.view.style({ flex: 1 }).children(
            Navigation(h, {
              props: {
                canGoBack: stack.length > 1,
                ...(AsyncResult.isSuccess(h.queries.reports) &&
                  h.queries.reports.value.length > 0 && {
                    alert: h.queries.reports.value.join(' '),
                  }),
              },
            }),
            Stack(h, {
              entries: stack,
              transition: StackTransition.slide({ swipeBack: StackSwipe.swipeBack() }),
              screen: (s, { route }) =>
                s.view.style({ flex: 1 }).children(
                  AppRoute.match(route, {
                    Gallery: () => Gallery(s, {}),
                    GalleryDemo: ({ params }) => Gallery(s, { props: { name: params.name } }),
                    Home: () => NativeWorkoutScreen(s, { props: {} }),
                    SignIn: () =>
                      NativeAuthScreen(s, { key: 'sign-in', props: { mode: 'sign-in' } }),
                    SignUp: () =>
                      NativeAuthScreen(s, { key: 'sign-up', props: { mode: 'sign-up' } }),
                    Workout: () => NativeWorkoutScreen(s, { props: {} }),
                    NotFound: () => NotFound(s, {}),
                  }),
                ),
            }),
          ),
      }),
  })
  .pipe(Component.provide(Reports.layer));

/**
 * Runs `mount` under the app's Router for as long as the app runs.
 *
 * The Router's Layer lives as long as the effect it is provided to, and `mount` returns once the root has
 * mounted. So the provide wraps the wait too: a Router closed after the mount still pushes, but no longer hears
 * the history pop that Back and the iOS edge swipe make, so those gestures stop going back.
 */
export const routed = <E, R>(mount: Effect.Effect<unknown, E, R>) =>
  mount.pipe(
    Effect.andThen(Effect.never),
    Effect.provide(NativeRouter.layer({ routes: AppRoute, prefixes: ['fond://', 'fond-dev://'] })),
  );
