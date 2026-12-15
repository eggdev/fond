import * as Native from '@effect/ui-native/Native';
import { AppRoute } from '@repo/application/ui/routes';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { tabBar } from '@repo/design-system/ui/native/tab-bar';
import { text } from '@repo/design-system/ui/native/text';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Effect, Match, Schema } from 'effect';
import { Command, Component, Router, UiSchema } from 'effect/ui';
import { CalendarCheck, Dumbbell, Package, UserCircle, UtensilsCrossed } from 'lucide';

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
});

/**
 * Shared native header bar. Shows a left-aligned route title, omits Back on tab
 * roots, shows Back before the title on nested routes, and keeps Gallery in `__DEV__`.
 */
export const Navigation = Native.component({
  name: 'Navigation',
  props: Schema.Struct({
    title: Schema.String,
    canGoBack: Schema.Boolean,
    isTabRoot: Schema.Boolean,
    alert: Schema.optional(Schema.String),
  }),
  model: Schema.Null,
  message: NavigationMessage,
  reads: Theme.nativeThemeReads,
})
  .make({
    init: () => null,
    update: {
      ClickedGallery: ($) => $.run(OpenGallery.make({})),
      ClickedBack: ($) => $.run(Router.Back.make().pipe(Command.asNoop)),
    },
    view: (h) => {
      const showBack = h.props.canGoBack && !h.props.isTabRoot;
      const space = NativeTokens.nativeMetrics.spacing;

      return Theme.header(h).children(
        h.props.alert !== undefined &&
          h.view
            .style({ paddingHorizontal: space * 4 })
            .children(text(h).prop('role', 'alert').children(h.props.alert)),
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
                    variant: 'ghost',
                    size: 'sm',
                    onPress: NavigationMessage.ClickedBack(),
                  }),
                Typography.h4(h).children(h.props.title),
              ),
            h.props.isTabRoot &&
              isDev &&
              button(h, {
                label: 'Gallery',
                variant: 'ghost',
                size: 'sm',
                onPress: NavigationMessage.ClickedGallery(),
              }).prop('accessibilityRole', 'link'),
          ),
      );
    },
  })
  .pipe(Component.provide(Router.Back.layer), Component.provide(OpenGallery.layer));

const TabBarMessage = UiSchema.TaggedEnum({
  SelectedTab: { tab: TabKey },
});

const TAB_ITEMS: ReadonlyArray<{
  readonly key: TabKey;
  readonly label: string;
  readonly icon: typeof CalendarCheck;
}> = [
  { key: 'today', label: 'Today', icon: CalendarCheck },
  { key: 'pantry', label: 'Pantry', icon: Package },
  { key: 'meals', label: 'Meals', icon: UtensilsCrossed },
  { key: 'train', label: 'Train', icon: Dumbbell },
  { key: 'account', label: 'Account', icon: UserCircle },
];

/** Docked native bottom tab bar rendered on tab-root routes. */
export const AppTabBar = Native.component({
  name: 'AppTabBar',
  props: Schema.Struct({ active: TabKey }),
  model: Schema.Null,
  message: TabBarMessage,
  reads: Theme.nativeThemeReads,
})
  .make({
    init: () => null,
    update: {
      SelectedTab: ($, { tab }) => $.run(SwitchTab.make({ tab })),
    },
    view: (h) =>
      tabBar(h, {
        label: 'Primary navigation',
        items: TAB_ITEMS.map((item) => ({
          key: item.key,
          label: item.label,
          icon: item.icon,
          active: h.props.active === item.key,
          onPress: TabBarMessage.SelectedTab({ tab: item.key }),
        })),
      }),
  })
  .pipe(Component.provide(SwitchTab.layer));
