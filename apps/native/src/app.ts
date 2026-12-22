import { Animation, Stack, StackSwipe, StackTransition } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as NativeRouter from '@effect/ui-native/NativeRouter';
import { AuthScreen } from '@features/auth/native/pages';
import { WorkoutScreen } from '@features/workout/native/workout-screen';
import * as NativeNavigation from '@repo/application/ui/native';
import { AppRoute } from '@repo/application/ui/routes';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { heading } from '@repo/design-system/ui/native/heading';
import { screen } from '@repo/design-system/ui/native/screen';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Reports } from '@repo/sync/ui/reports';
import { Effect, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Router, RouterStack, UiSchema } from 'effect/ui';
import { ChevronLeft, UserRound } from 'lucide';

import { Gallery } from '@/src/gallery';

const { nativeMetrics: m } = NativeTokens;
const galleryEnabled = () => typeof __DEV__ !== 'undefined' && __DEV__;
const destinations: ReadonlyArray<{ label: string; href: string }> = [];

const NotFoundMessage = UiSchema.TaggedEnum({ ClickedHome: {} });
const NotFound = Native.component({
  name: 'NotFound',
  props: Schema.Struct({ returnToWorkout: Schema.Boolean }),
  model: Schema.Null,
  message: NotFoundMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {
    ClickedHome: ($) =>
      $.props.returnToWorkout
        ? $.run(NativeNavigation.back())
        : $.run(NativeNavigation.replace(AppRoute.Home())),
  },
  view: (h) =>
    screen(h).children(
      h.scroll
        .style({ flex: 1 })
        .contentContainerStyle({ flexGrow: 1, justifyContent: 'center', padding: m.spacing * 6 })
        .children(
          h.view
            .style({
              alignSelf: 'center',
              width: '100%',
              maxWidth: m.spacing * 112,
              gap: m.spacing * 4,
            })
            .children(
              heading(h).children('Page not found'),
              Typography.lead(h).children('This Fond link may be incomplete or out of date.'),
              button(h, {
                element: h.view.forward((control) =>
                  control.prop('accessibilityRole', 'link').style({ minHeight: m.controlHeight }),
                ),
                label: h.props.returnToWorkout ? 'Back to workout' : 'Go to Today',
                variant: 'primary',
                onPress: NotFoundMessage.ClickedHome(),
              }),
            ),
        ),
    ),
});

const NavigationMessage = UiSchema.TaggedEnum({
  ClickedBack: {},
  ClickedAccount: {},
  ClickedToday: {},
  ClickedDestination: { href: Schema.String },
});

class Navigate extends Command.Service<Navigate>()('Navigate', {
  args: { href: Schema.String },
}) {
  static readonly layer = this.toLayer(
    Router.Router.pipe(
      Effect.map(
        (router) =>
          ({ href }) =>
            router.navigate(href).pipe(Effect.asVoid),
      ),
    ),
  );
}

const ShellDef = Native.component({
  name: 'StudioShell',
  props: Schema.Struct({
    stack: RouterStack.Stack(AppRoute),
    alert: Schema.optional(Schema.String),
  }),
  model: Schema.Null,
  message: NavigationMessage,
  reads: Theme.nativeThemeReads,
});

const isWorkout = (route: typeof AppRoute.Type | undefined) =>
  route?._tag === 'Home' || route?._tag === 'Workout';

const featureLinks = ShellDef.fragment((h) =>
  h.scroll
    .prop('horizontal', true)
    .style({ flexGrow: 0 })
    .children(
      destinations.map(({ label, href }) =>
        button(h, {
          element: h.view
            .key(href)
            .forward((control) =>
              control.prop('accessibilityRole', 'link').style({ minHeight: m.controlHeight }),
            ),
          label,
          variant: 'ghost',
          onPress: NavigationMessage.ClickedDestination({ href }),
        }),
      ),
    ),
);

const studioHeader = ShellDef.fragment((h) => {
  const { stack, alert } = h.props;
  const route = stack.at(-1)?.route;
  const canGoBack = stack.length > 1;
  const account = route?._tag === 'SignIn' || route?._tag === 'SignUp';
  const workout = isWorkout(route);
  const { isWide, scheme } = h.reads.theme;
  const studio = scheme === 'dark' ? 'Nocturne' : 'Sunlit';
  return Theme.header(h).children(
    h.view
      .style({
        flexDirection: 'row',
        alignItems: 'center',
        gap: m.spacing * 2,
        paddingHorizontal: m.spacing * (isWide ? 6 : 4),
        paddingVertical: m.spacing,
      })
      .children(
        canGoBack &&
          button(h, {
            element: h.view.forward((control) =>
              control.style({ minHeight: m.controlHeight, paddingHorizontal: m.spacing }),
            ),
            label: 'Back',
            variant: 'ghost',
            icon: ChevronLeft,
            onPress: NavigationMessage.ClickedBack(),
          }),
        (!canGoBack || account) &&
          (workout && isWide ? Typography.large(h).children(studio) : Theme.wordmark(h, 'Fond')),
        h.view.style({ flex: 1 }),
        workout &&
          button(h, {
            element: h.view.forward((control) =>
              control.prop('accessibilityRole', 'link').style({ minHeight: m.controlHeight }),
            ),
            label: 'Account',
            variant: 'ghost',
            icon: UserRound,
            onPress: NavigationMessage.ClickedAccount(),
          }),
        account &&
          !canGoBack &&
          button(h, {
            element: h.view.forward((control) =>
              control.prop('accessibilityRole', 'link').style({ minHeight: m.controlHeight }),
            ),
            label: 'Today',
            variant: 'ghost',
            onPress: NavigationMessage.ClickedToday(),
          }),
        Theme.AppearanceToggle(h, {}),
      ),
    !canGoBack && destinations.length > 0 && featureLinks(h),
    alert !== undefined &&
      h.scroll
        .style({ maxHeight: m.rowHeight * 2, flexGrow: 0 })
        .contentContainerStyle({ paddingHorizontal: m.spacing * 4, paddingBottom: m.spacing * 2 })
        .children(
          Typography.muted(h)
            .prop('accessibilityRole', 'alert')
            .prop('accessibilityLiveRegion', 'polite')
            .children(alert),
        ),
  );
});

const Shell = ShellDef.make({
  init: () => null,
  update: {
    ClickedBack: ($) => $.run(NativeNavigation.back()),
    ClickedDestination: ($, { href }) => $.run(Navigate.make({ href })),
    ClickedAccount: ($) => $.run(Router.push(AppRoute, AppRoute.SignIn()).pipe(Command.asNoop)),
    ClickedToday: ($) => $.run(NativeNavigation.replace(AppRoute.Home())),
  },
  view: (h) => {
    const { stack } = h.props;
    return h.view.style({ flex: 1, backgroundColor: h.reads.theme.bg }).children(
      studioHeader(h),
      Stack(h, {
        entries: stack,
        transition: StackTransition.slide({
          swipeBack: StackSwipe.swipeBack(),
          transition: h.reads.theme.reducedMotion ? Animation.immediate : undefined,
        }),
        screen: (s, { route, id }) => {
          const index = stack.findIndex((entry) => entry.id === id);
          const returnToWorkout = index > 0 && isWorkout(stack[index - 1]?.route);
          const notFound = () => NotFound(s, { props: { returnToWorkout } });
          return s.view.style({ flex: 1 }).children(
            AppRoute.match(route, {
              Gallery: () => (galleryEnabled() ? Gallery(s, {}) : notFound()),
              GalleryDemo: ({ params }) =>
                galleryEnabled() ? Gallery(s, { props: { name: params.name } }) : notFound(),
              Home: () => WorkoutScreen(s, { props: {} }),
              SignIn: () =>
                AuthScreen(s, { key: 'sign-in', props: { mode: 'sign-in', returnToWorkout } }),
              SignUp: () =>
                AuthScreen(s, { key: 'sign-up', props: { mode: 'sign-up', returnToWorkout } }),
              Workout: () => WorkoutScreen(s, { props: {} }),
              NotFound: notFound,
            }),
          );
        },
      }),
    );
  },
}).pipe(Component.provide(Navigate.layer));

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
          Shell(h, {
            props: {
              stack,
              ...(AsyncResult.isSuccess(h.queries.reports) &&
                h.queries.reports.value.length > 0 && {
                  alert: h.queries.reports.value.join(' '),
                }),
            },
          }),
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
