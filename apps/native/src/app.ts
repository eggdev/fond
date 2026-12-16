import {
  KeyboardAvoidingView,
  Modal,
  SafeArea,
  Stack,
  StackSwipe,
  StackTransition,
} from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as NativeRouter from '@effect/ui-native/NativeRouter';
import { AuthScreen } from '@features/auth/native/pages';
import * as FondMessages from '@features/fond/model/fond-messages';
import { FondScreen } from '@features/fond/native/fond-screen';
import * as Pages from '@features/notes/native/pages';
import { AppRoute } from '@repo/application/ui/routes';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { heading } from '@repo/design-system/ui/native/heading';
import { screen } from '@repo/design-system/ui/native/screen';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Reports } from '@repo/sync/ui/reports';
import { Effect, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Router, RouterStack, UiSchema } from 'effect/ui';

import { Gallery } from '@/src/gallery';
import * as NavigationUi from '@/src/navigation';
import * as QuickActions from '@/src/quick-actions';

const QuickActionsSheet = QuickActions.createQuickActionsSheet((h, onDismiss, content) =>
  Modal(h, {
    presentationStyle: 'pageSheet',
    animationType: h.reads.theme.reducedMotion ? 'none' : 'slide',
    allowSwipeDismissal: true,
    onRequestClose: onDismiss,
  }).children(
    SafeArea(h)
      .style({ flex: 1, backgroundColor: h.reads.theme.bg })
      .children(
        KeyboardAvoidingView(h, {
          props: {
            behavior: 'padding',
            offset: NativeTokens.nativeMetrics.spacing * 14,
          },
          view: (avoiding) => avoiding.root(h.view.style({ flex: 1 })).children(content),
        }),
      ),
  ),
);

const NotFoundMessage = UiSchema.TaggedEnum({ ClickedHome: {} });
const NotFound = Native.component({
  name: 'NotFound',
  model: Schema.Null,
  message: NotFoundMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {
    ClickedHome: ($) => $.run(Router.replace(AppRoute, AppRoute.Today()).pipe(Command.asNoop)),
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

const AppModel = Schema.Struct({
  stack: RouterStack.Stack(AppRoute),
  quickActionsOpen: Schema.Boolean,
  pantryTab: FondMessages.PantryTabSchema,
});

const Message = UiSchema.TaggedEnum({
  Navigated: { navigation: RouterStack.Navigation(AppRoute) },
  OpenedQuickActions: {},
  ClosedQuickActions: {},
  RequestedAccount: {},
  RequestedShoppingList: {},
  RequestedPantry: {},
  RequestedToday: {},
});

export const App = Native.component({
  name: 'App',
  queries: { reports: { query: Reports, args: () => ({}) } },
  props: Schema.Struct({
    stack: RouterStack.Stack(AppRoute),
  }),
  model: AppModel,
  message: Message,
})
  .make({
    init: ($) => ({ stack: $.props.stack, quickActionsOpen: false, pantryTab: 'stock' }),
    update: {
      Navigated: ($, { navigation }) =>
        $.evolve({ stack: RouterStack.follow(AppRoute, $.model.stack, navigation) }),
      OpenedQuickActions: ($) => $.evolve({ quickActionsOpen: true }),
      ClosedQuickActions: ($) => $.evolve({ quickActionsOpen: false }),
      RequestedAccount: ($) =>
        $.evolve({ quickActionsOpen: false }).run(NavigationUi.SwitchTab.make({ tab: 'account' })),
      RequestedShoppingList: ($) =>
        $.evolve({ quickActionsOpen: false, pantryTab: 'shopping' }).run(
          NavigationUi.SwitchTab.make({ tab: 'pantry' }),
        ),
      RequestedPantry: ($) =>
        $.evolve({ quickActionsOpen: false, pantryTab: 'stock' }).run(
          NavigationUi.SwitchTab.make({ tab: 'pantry' }),
        ),
      RequestedToday: ($) =>
        $.evolve({ quickActionsOpen: false }).run(NavigationUi.SwitchTab.make({ tab: 'today' })),
    },
    subscriptions: ({ model }) => [
      RouterStack.subscription(AppRoute, model.stack, (navigation) =>
        Message.Navigated({ navigation }),
      ),
    ],
    view: (h, model) => {
      const { stack } = model;
      const current = stack.at(-1) ?? stack[0];
      const activeTab = NavigationUi.activeTabForRoute(current.route);

      return Theme.NativeThemeProvider(h, {
        view: () =>
          h.view.style({ flex: 1 }).children(
            NavigationUi.Navigation(h, {
              props: {
                title: NavigationUi.routeTitle(current.route),
                canGoBack: stack.length > 1,
                isTabRoot: activeTab !== null,
                activeTab,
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
                    Home: () => FondScreen(s, { key: 'today', props: { section: 'today' } }),
                    Today: () => FondScreen(s, { key: 'today', props: { section: 'today' } }),
                    Pantry: () =>
                      FondScreen(s, {
                        key: 'pantry',
                        props: { section: 'pantry', initialPantryTab: model.pantryTab },
                      }),
                    Fond: () =>
                      FondScreen(s, {
                        key: 'pantry',
                        props: { section: 'pantry', initialPantryTab: model.pantryTab },
                      }),
                    Meals: () => FondScreen(s, { key: 'meals', props: { section: 'meals' } }),
                    Train: () => FondScreen(s, { key: 'train', props: { section: 'train' } }),
                    Account: () => FondScreen(s, { key: 'account', props: { section: 'account' } }),
                    Gallery: () => Gallery(s, {}),
                    GalleryDemo: ({ params }) => Gallery(s, { props: { name: params.name } }),
                    Notes: ({ search }) => Pages.notesPage(s, search.space),
                    SignIn: () => AuthScreen(s, { key: 'sign-in', props: { mode: 'sign-in' } }),
                    SignUp: () => AuthScreen(s, { key: 'sign-up', props: { mode: 'sign-up' } }),
                    NotFound: () => NotFound(s, {}),
                  }),
                ),
            }),
            activeTab !== null &&
              NavigationUi.AppTabBar(h, {
                props: { active: activeTab },
                onEmit: {
                  RequestedQuickActions: () => Message.OpenedQuickActions(),
                },
              }),
            QuickActionsSheet(h, {
              props: { open: model.quickActionsOpen },
              onEmit: {
                Closed: () => Message.ClosedQuickActions(),
                RequestedAccount: () => Message.RequestedAccount(),
                RequestedShoppingList: () => Message.RequestedShoppingList(),
                RequestedPantry: () => Message.RequestedPantry(),
                RequestedToday: () => Message.RequestedToday(),
              },
            }),
          ),
      });
    },
  })
  .pipe(Component.provide(Reports.layer), Component.provide(NavigationUi.SwitchTab.layer));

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
