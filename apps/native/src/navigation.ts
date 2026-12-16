import * as Native from '@effect/ui-native/Native';
import { AppRoute } from '@repo/application/ui/routes';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import { tabBar } from '@repo/design-system/ui/native/tab-bar';
import { text } from '@repo/design-system/ui/native/text';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Effect, Match, Schema } from 'effect';
import { Command, Component, Router, UiSchema } from 'effect/ui';
import {
  CalendarCheck,
  ChevronLeft,
  Dumbbell,
  Package,
  Plus,
  UserCircle,
  UtensilsCrossed,
  X,
} from 'lucide';

import * as FondNative from '@/lib/fond-native';
import { OpenGallery } from '@/src/gallery';

const isDev = typeof __DEV__ !== 'undefined' && __DEV__;

export const TabKey = Schema.Literals(['today', 'pantry', 'meals', 'train', 'account']);
export type TabKey = typeof TabKey.Type;

function routeForTab(tab: TabKey): typeof AppRoute.Type {
  return Match.value(tab).pipe(
    Match.when('today', () => AppRoute.Today()),
    Match.when('pantry', () => AppRoute.Pantry()),
    Match.when('meals', () => AppRoute.Meals()),
    Match.when('train', () => AppRoute.Train()),
    Match.when('account', () => AppRoute.Account()),
    Match.exhaustive,
  );
}

const asTab = (value: TabKey): TabKey | null => value;

/** Returns the active bottom tab for tab-root routes, or `null` for nested routes. */
export function activeTabForRoute(route: typeof AppRoute.Type): TabKey | null {
  return AppRoute.match(route, {
    Home: () => asTab('today'),
    Today: () => asTab('today'),
    Pantry: () => asTab('pantry'),
    Fond: () => asTab('pantry'),
    Meals: () => asTab('meals'),
    Train: () => asTab('train'),
    Account: () => asTab('account'),
    Gallery: () => null,
    GalleryDemo: () => null,
    Notes: () => null,
    SignIn: () => null,
    SignUp: () => null,
    NotFound: () => null,
  });
}

/** Left-aligned title rendered in the shared native navigation header. */
export function routeTitle(route: typeof AppRoute.Type): string {
  return AppRoute.match(route, {
    Home: () => 'Today',
    Today: () => 'Today',
    Pantry: () => 'Pantry',
    Fond: () => 'Pantry',
    Meals: () => 'Meals',
    Train: () => 'Train',
    Account: () => 'Account',
    Gallery: () => 'Gallery',
    GalleryDemo: ({ params }) => params.name,
    Notes: () => 'Notes',
    SignIn: () => 'Sign in',
    SignUp: () => 'Create account',
    NotFound: () => 'Page not found',
  });
}

/** Replaces the current history entry with a tab destination so switching tabs never piles up Back history. */
export class SwitchTab extends Command.Service<SwitchTab>()('native/SwitchTab', {
  args: { tab: TabKey },
}) {
  static readonly layer = this.toLayer(
    Router.Router.pipe(
      Effect.map(
        (router) =>
          ({ tab }) =>
            router.replace(routeForTab(tab)).pipe(Effect.asVoid),
      ),
    ),
  );
}

const NavigationMessage = UiSchema.TaggedEnum({
  ClickedBack: {},
  ClickedGallery: {},
  ClickedAccount: {},
  ClickedDismissAlert: { alert: Schema.String },
});

const NavigationEvents = UiSchema.TaggedEnum({
  DismissedAlert: { alert: Schema.String },
});

/**
 * Shared native header bar. Shows a left-aligned route title, omits Back on tab
 * roots, shows Back before the title on nested routes, keeps Account 1 tap away,
 * and keeps Gallery in `__DEV__`.
 */
export const Navigation = Native.component({
  name: 'Navigation',
  props: Schema.Struct({
    title: Schema.String,
    canGoBack: Schema.Boolean,
    isTabRoot: Schema.Boolean,
    activeTab: Schema.optional(Schema.NullOr(TabKey)),
    alert: Schema.optional(Schema.String),
  }),
  model: Schema.Null,
  message: NavigationMessage,
  events: NavigationEvents,
  reads: Theme.nativeThemeReads,
})
  .make({
    init: () => null,
    update: {
      ClickedGallery: ($) => $.run(OpenGallery.make({})),
      ClickedAccount: ($) => $.run(SwitchTab.make({ tab: 'account' })),
      ClickedBack: ($) => $.run(Router.Back.make().pipe(Command.asNoop)),
      ClickedDismissAlert: ($, { alert }) => $.emit(NavigationEvents.DismissedAlert({ alert })),
    },
    view: (h) => {
      const showBack = h.props.canGoBack && !h.props.isTabRoot;
      const space = NativeTokens.nativeMetrics.spacing;
      const alertText = h.props.alert;

      return Theme.header(h).children(
        alertText !== undefined &&
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: space * 2,
              paddingHorizontal: space * 4,
            })
            .children(
              h.view
                .style({ flex: 1, minWidth: 0 })
                .children(text(h).prop('role', 'alert').children(alertText)),
              iconButton(h, {
                variant: 'ghost',
                size: 'sm',
                ariaLabel: 'Dismiss alert',
                onPress: NavigationMessage.ClickedDismissAlert({ alert: alertText }),
              }).children(uiIcon(h, { icon: X, size: 16, color: h.reads.theme.fgMuted })),
            ),
        h.view
          .style({
            minHeight: NativeTokens.nativeMetrics.controlHeight + space * 4,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: space * 3,
            paddingHorizontal: space * 4,
          })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: space * 2,
                flexShrink: 1,
              })
              .children(
                showBack &&
                  button(h, {
                    label: 'Back',
                    icon: ChevronLeft,
                    variant: 'ghost',
                    size: 'sm',
                    onPress: NavigationMessage.ClickedBack(),
                  }),
                Typography.h4(h).children(h.props.title),
              ),
            h.props.isTabRoot &&
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space * 2,
                })
                .children(
                  isDev &&
                    button(h, {
                      label: 'Gallery',
                      variant: 'ghost',
                      size: 'sm',
                      onPress: NavigationMessage.ClickedGallery(),
                    }).prop('accessibilityRole', 'link'),
                  button(h, {
                    label: 'Account',
                    icon: UserCircle,
                    variant: h.props.activeTab === 'account' ? 'secondary' : 'ghost',
                    size: 'sm',
                    onPress: NavigationMessage.ClickedAccount(),
                  }).prop('accessibilityState', { selected: h.props.activeTab === 'account' }),
                ),
          ),
      );
    },
  })
  .pipe(
    Component.provide(Router.Back.layer),
    Component.provide(OpenGallery.layer),
    Component.provide(SwitchTab.layer),
  );

const TabBarMessage = UiSchema.TaggedEnum({
  SelectedTab: { tab: TabKey },
  PressedQuickActions: {},
});

const TabBarEvents = UiSchema.TaggedEnum({
  RequestedQuickActions: {},
});

const PlaySelectionHaptic = Command.make('native/PlaySelectionHaptic', {}, () =>
  Effect.sync(() => FondNative.playHaptic('selection')).pipe(Effect.as(Component.noop)),
);

const TAB_ITEMS: ReadonlyArray<{
  readonly key: TabKey;
  readonly label: string;
  readonly icon: typeof CalendarCheck;
  readonly systemImage: string;
}> = [
  { key: 'today', label: 'Today', icon: CalendarCheck, systemImage: 'calendar.badge.clock' },
  { key: 'pantry', label: 'Pantry', icon: Package, systemImage: 'shippingbox' },
  { key: 'meals', label: 'Meals', icon: UtensilsCrossed, systemImage: 'fork.knife' },
  { key: 'train', label: 'Train', icon: Dumbbell, systemImage: 'dumbbell' },
];

/** Docked native bottom tab bar rendered on tab-root routes with Liquid Glass + Quick Actions action. */
export const AppTabBar = Native.component({
  name: 'AppTabBar',
  props: Schema.Struct({ active: TabKey }),
  model: Schema.Null,
  message: TabBarMessage,
  events: TabBarEvents,
  reads: Theme.nativeThemeReads,
})
  .make({
    init: () => null,
    update: {
      SelectedTab: ($, { tab }) => $.run(SwitchTab.make({ tab })),
      PressedQuickActions: ($) =>
        $.emit(TabBarEvents.RequestedQuickActions()).run(PlaySelectionHaptic.make()),
    },
    view: (h) =>
      tabBar(h, {
        label: 'Primary navigation',
        showLabels: true,
        items: TAB_ITEMS.map((item) => ({
          key: item.key,
          label: item.label,
          icon: item.icon,
          systemImage: item.systemImage,
          active: h.props.active === item.key,
          onPress: TabBarMessage.SelectedTab({ tab: item.key }),
        })),
        action: {
          label: 'Quick actions',
          icon: Plus,
          systemImage: 'plus',
          onPress: TabBarMessage.PressedQuickActions(),
          testID: 'quick-actions',
        },
      }),
  })
  .pipe(Component.provide(SwitchTab.layer));
