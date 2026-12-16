import {
  Animation,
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
import * as Fond from '@features/fond/model/fond';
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
import { Effect, Queue, Schema, Stream } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Router, RouterStack, Subscription, UiSchema } from 'effect/ui';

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

const isDev = typeof __DEV__ !== 'undefined' && __DEV__;

/** Wraps a native screen surface in padding-based keyboard avoidance. */
export function avoidKeyboard<M, R>(h: Native.H<M>, content: Native.NoTextInput<M, R>) {
  return KeyboardAvoidingView(h, {
    props: { behavior: 'padding' },
    view: (avoiding) => avoiding.root(h.view.style({ flex: 1 })).children(content),
  });
}

const activeProfileListeners = new Set<(profileId: string) => void>();
let latestActiveProfileId: string | null = null;

const BroadcastProfile = Command.make(
  'native/BroadcastProfile',
  { args: { profileId: Schema.String } },
  ({ profileId }) =>
    Effect.sync(() => {
      latestActiveProfileId = profileId;
      for (const listener of activeProfileListeners) {
        listener(profileId);
      }
    }).pipe(Effect.as(Component.noop)),
);

const FondRouteMessage = UiSchema.TaggedEnum({
  RequestedSignIn: {},
  SelectedProfile: { profileId: Schema.String },
  RequestedSection: { section: Fond.FondSection },
});

const FondRouteScreen = Native.component({
  name: 'FondRouteScreen',
  props: Schema.Struct({
    section: Fond.FondSection,
    initialPantryTab: Schema.optional(FondMessages.PantryTabSchema),
    activeProfileId: Schema.optional(Schema.String),
  }),
  model: Schema.Null,
  message: FondRouteMessage,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {
    RequestedSignIn: ($) => $.run(Router.push(AppRoute, AppRoute.SignIn()).pipe(Command.asNoop)),
    SelectedProfile: ($, { profileId }) => $.run(BroadcastProfile.make({ profileId })),
    RequestedSection: ($, { section }) => $.run(NavigationUi.SwitchTab.make({ tab: section })),
  },
  view: (h) =>
    FondScreen(h, {
      key: 'fond',
      props: {
        section: h.props.section,
        ...(h.props.initialPantryTab === undefined
          ? {}
          : { initialPantryTab: h.props.initialPantryTab }),
        ...(h.props.activeProfileId === undefined
          ? {}
          : { activeProfileId: h.props.activeProfileId }),
      },
      onEmit: {
        RequestedSignIn: () => FondRouteMessage.RequestedSignIn(),
        SelectedProfile: ({ profileId }) => FondRouteMessage.SelectedProfile({ profileId }),
        RequestedSection: ({ section }) => FondRouteMessage.RequestedSection({ section }),
      },
    }),
});

const AppModel = Schema.Struct({
  stack: RouterStack.Stack(AppRoute),
  quickActionsOpen: Schema.Boolean,
  pantryTab: FondMessages.PantryTabSchema,
  activeProfileId: Schema.NullOr(Schema.String),
  dismissedAlertText: Schema.NullOr(Schema.String),
});

const Message = UiSchema.TaggedEnum({
  Navigated: { navigation: RouterStack.Navigation(AppRoute) },
  OpenedQuickActions: {},
  ClosedQuickActions: {},
  RequestedAccount: {},
  RequestedShoppingList: {},
  RequestedPantry: {},
  RequestedToday: {},
  SelectedProfile: { profileId: Schema.String },
  DismissedAlert: { alert: Schema.String },
});

function activeProfileStream() {
  return Stream.callback<string>((queue) => {
    const listener = (profileId: string) => {
      Queue.offerUnsafe(queue, profileId);
    };
    return Effect.acquireRelease(
      Effect.sync(() => {
        activeProfileListeners.add(listener);
        if (latestActiveProfileId !== null) {
          Queue.offerUnsafe(queue, latestActiveProfileId);
        }
        return listener;
      }),
      (registered) =>
        Effect.sync(() => {
          activeProfileListeners.delete(registered);
        }),
    );
  }).pipe(Stream.map((profileId) => Message.SelectedProfile({ profileId })));
}

const AppShell = Native.component({
  name: 'AppShell',
  queries: { reports: { query: Reports, args: () => ({}) } },
  props: Schema.Struct({
    stack: RouterStack.Stack(AppRoute),
  }),
  model: AppModel,
  message: Message,
  reads: Theme.nativeThemeReads,
})
  .make({
    init: ($) => ({
      stack: $.props.stack,
      quickActionsOpen: false,
      pantryTab: 'stock',
      activeProfileId: null,
      dismissedAlertText: null,
    }),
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
      SelectedProfile: ($, { profileId }) => $.evolve({ activeProfileId: profileId }),
      DismissedAlert: ($, { alert }) => $.evolve({ dismissedAlertText: alert }),
    },
    subscriptions: ({ model }) => [
      RouterStack.subscription(AppRoute, model.stack, (navigation) =>
        Message.Navigated({ navigation }),
      ),
      Subscription.make('app-active-profile', 'singleton', activeProfileStream),
    ],
    view: (h, model) => {
      const { stack } = model;
      const current = stack.at(-1) ?? stack[0];
      const activeTab = NavigationUi.activeTabForRoute(current.route);
      const profileProp =
        model.activeProfileId === null ? {} : { activeProfileId: model.activeProfileId };

      const reportText =
        AsyncResult.isSuccess(h.queries.reports) && h.queries.reports.value.length > 0
          ? h.queries.reports.value.join(' ')
          : undefined;
      const alert =
        reportText !== undefined && model.dismissedAlertText !== reportText
          ? reportText
          : undefined;

      return h.view.style({ flex: 1 }).children(
        NavigationUi.Navigation(h, {
          props: {
            title: NavigationUi.routeTitle(current.route),
            canGoBack: stack.length > 1,
            isTabRoot: activeTab !== null,
            activeTab,
            ...(alert !== undefined && { alert }),
          },
          onEmit: {
            DismissedAlert: ({ alert: dismissed }) => Message.DismissedAlert({ alert: dismissed }),
          },
        }),
        avoidKeyboard(
          h,
          Stack(h, {
            entries: stack,
            transition: StackTransition.slide({
              swipeBack: StackSwipe.swipeBack(),
              ...(h.reads.theme.reducedMotion ? { transition: Animation.immediate } : {}),
            }),
            screen: (s, { route }) =>
              s.view.style({ flex: 1 }).children(
                AppRoute.match(route, {
                  Home: () =>
                    FondRouteScreen(s, {
                      key: 'fond',
                      props: { section: 'today', ...profileProp },
                    }),
                  Today: () =>
                    FondRouteScreen(s, {
                      key: 'fond',
                      props: { section: 'today', ...profileProp },
                    }),
                  Pantry: () =>
                    FondRouteScreen(s, {
                      key: 'fond',
                      props: {
                        section: 'pantry',
                        initialPantryTab: model.pantryTab,
                        ...profileProp,
                      },
                    }),
                  Fond: () =>
                    FondRouteScreen(s, {
                      key: 'fond',
                      props: {
                        section: 'pantry',
                        initialPantryTab: model.pantryTab,
                        ...profileProp,
                      },
                    }),
                  Meals: () =>
                    FondRouteScreen(s, {
                      key: 'fond',
                      props: { section: 'meals', ...profileProp },
                    }),
                  Train: () =>
                    FondRouteScreen(s, {
                      key: 'fond',
                      props: { section: 'train', ...profileProp },
                    }),
                  Account: () =>
                    FondRouteScreen(s, {
                      key: 'fond',
                      props: { section: 'account', ...profileProp },
                    }),
                  Gallery: () => (isDev ? Gallery(s, {}) : NotFound(s, {})),
                  GalleryDemo: ({ params }) =>
                    isDev ? Gallery(s, { props: { name: params.name } }) : NotFound(s, {}),
                  Notes: ({ search }) =>
                    isDev ? Pages.notesPage(s, search.space) : NotFound(s, {}),
                  SignIn: () => AuthScreen(s, { key: 'sign-in', props: { mode: 'sign-in' } }),
                  SignUp: () => AuthScreen(s, { key: 'sign-up', props: { mode: 'sign-up' } }),
                  NotFound: () => NotFound(s, {}),
                }),
              ),
          }),
        ),
        activeTab !== null &&
          NavigationUi.AppTabBar(h, {
            props: { active: activeTab },
            onEmit: {
              RequestedQuickActions: () => Message.OpenedQuickActions(),
            },
          }),
        QuickActionsSheet(h, {
          props: { open: model.quickActionsOpen, ...profileProp },
          onEmit: {
            Closed: () => Message.ClosedQuickActions(),
            RequestedAccount: () => Message.RequestedAccount(),
            RequestedShoppingList: () => Message.RequestedShoppingList(),
            RequestedPantry: () => Message.RequestedPantry(),
            RequestedToday: () => Message.RequestedToday(),
          },
        }),
      );
    },
  })
  .pipe(Component.provide(Reports.layer), Component.provide(NavigationUi.SwitchTab.layer));

export const App = Native.component({
  name: 'App',
  props: Schema.Struct({
    stack: RouterStack.Stack(AppRoute),
  }),
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    Theme.NativeThemeProvider(h, {
      view: () => AppShell(h, { props: { stack: h.props.stack } }),
    }),
});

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
    Effect.provide(
      NativeRouter.layer({
        routes: AppRoute,
        prefixes: isDev ? ['fond://', 'fond-dev://'] : ['fond://'],
      }),
    ),
  );
