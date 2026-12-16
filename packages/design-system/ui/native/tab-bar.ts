import { Pressable, SafeArea } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  TabBarAction,
  TabBarItem,
  TabBarOptions,
} from '@repo/design-system/ui/tab-bar-options';
import * as View from 'effect/ui/View';

type NativeTabBarItemProp = {
  readonly key: string;
  readonly title: string;
  readonly systemImage: string;
  readonly badge?: string | undefined;
};

type NativeTabBarActionProp = {
  readonly title: string;
  readonly systemImage: string;
  readonly identifier: string;
};

type NativeTabBarProps = Native.ViewProps & {
  readonly items?: ReadonlyArray<NativeTabBarItemProp> | undefined;
  readonly selected?: string | undefined;
  readonly action?: NativeTabBarActionProp | null | undefined;
  readonly showLabels?: boolean | undefined;
};

type NativeTabBarEvents = {
  readonly layout: Native.LayoutPayload;
  readonly selectTab: { readonly key?: string | undefined };
  readonly action: globalThis.Record<string, unknown>;
};

function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getExpoObject(): globalThis.Record<string, unknown> | undefined {
  const raw: unknown = Reflect.get(globalThis, 'expo');
  return isRecord(raw) ? raw : undefined;
}

function getViewConfig(moduleName: string, viewName?: string): unknown {
  const expo = getExpoObject();
  const fn = expo?.['getViewConfig'];
  if (typeof fn !== 'function') {
    return undefined;
  }
  return viewName === undefined
    ? Reflect.apply(fn, expo, [moduleName])
    : Reflect.apply(fn, expo, [moduleName, viewName]);
}

function hasFondNativeTabBar(): boolean {
  const config = getViewConfig('FondNative', 'TabBarView') ?? getViewConfig('FondNative');
  return config !== null && config !== undefined;
}

/** Standard iOS home-indicator bottom inset when keyWindow safe-area insets are not ready yet on cold start. */
const FALLBACK_IOS_BOTTOM_INSET = 34;
const NATIVE_TAB_BAR_BASE_HEIGHT = 49;
const NATIVE_TAB_BAR_MIN_HEIGHT = 72;

let lastMeasuredBottomInset: number | null = null;

function readRawNativeInsets(): globalThis.Record<string, unknown> | undefined {
  const modules = getExpoObject()?.['modules'];
  if (!isRecord(modules)) {
    return undefined;
  }
  const fondNative = modules['FondNative'];
  if (!isRecord(fondNative)) {
    return undefined;
  }
  const insetsFn = fondNative['insets'];
  if (typeof insetsFn !== 'function') {
    return undefined;
  }
  const insets: unknown = Reflect.apply(insetsFn, fondNative, []);
  return isRecord(insets) ? insets : undefined;
}

function readNonNegativeInset(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

function readBottomInset(): number {
  const fallback = lastMeasuredBottomInset ?? FALLBACK_IOS_BOTTOM_INSET;
  try {
    const insets = readRawNativeInsets();
    if (!insets) {
      return fallback;
    }
    const top = readNonNegativeInset(insets['top']) ?? 0;
    const bottom = readNonNegativeInset(insets['bottom']);
    if (bottom === null) {
      return fallback;
    }
    // Before iOS attaches keyWindow on cold start, safeAreaInsets returns all zeros.
    // Keep the home-indicator fallback until the window reports a real status-bar or bottom inset.
    if (bottom === 0 && top === 0) {
      return fallback;
    }
    lastMeasuredBottomInset = bottom;
    return bottom;
  } catch {
    return fallback;
  }
}

function nativeTabBarViewName(): string {
  const appId = getExpoObject()?.['__expo_app_identifier__'];
  const suffix = typeof appId === 'string' && appId.length > 0 ? `_${appId}` : '';
  const namedConfig = getViewConfig('FondNative', 'TabBarView');
  const hasNamed = namedConfig !== null && namedConfig !== undefined;
  return hasNamed
    ? `ViewManagerAdapter_FondNative_TabBarView${suffix}`
    : `ViewManagerAdapter_FondNative${suffix}`;
}

const nativeTabBarBase = Native.defineView(
  () =>
    new Native.Element<
      never,
      never,
      NativeTabBarEvents,
      'fondNativeTabBar',
      Native.ViewStyle,
      NativeTabBarProps
    >('fondNativeTabBar'),
  {
    viewName: () => nativeTabBarViewName(),
    events: {
      topSelectTab(node, payload, host) {
        host.fire(node, 'selectTab', payload);
      },
      topAction(node, payload, host) {
        host.fire(node, 'action', payload);
      },
    },
  },
);

function renderNativeLiquidGlassTabBar<M>(
  options: TabBarOptions<M>,
): Native.Element<
  M,
  never,
  NativeTabBarEvents,
  'fondNativeTabBar',
  Native.ViewStyle,
  NativeTabBarProps
> {
  const activeItem = options.items.find((item) => item.active);
  const nativeItems: ReadonlyArray<NativeTabBarItemProp> = options.items.map((item) => ({
    key: item.key,
    title: item.label,
    systemImage: item.systemImage ?? 'circle',
    ...(item.badge === undefined ? {} : { badge: item.badge }),
  }));
  const nativeAction: NativeTabBarActionProp | null = options.action
    ? {
        title: options.action.label,
        systemImage: options.action.systemImage ?? 'plus',
        identifier: options.action.testID ?? 'quick-actions',
      }
    : null;

  const messagesByKey = new Map<string, M | undefined>(
    options.items.map((item) => [item.key, item.onPress]),
  );
  const actionMessage = options.action?.onPress;

  const handlers: globalThis.Record<string, (event: unknown) => M | undefined> = {
    selectTab: (event) => {
      const key = isRecord(event) ? event['key'] : undefined;
      return typeof key === 'string' ? messagesByKey.get(key) : undefined;
    },
    ...(actionMessage === undefined ? {} : { action: () => actionMessage }),
  };

  const height = Math.max(
    NATIVE_TAB_BAR_MIN_HEIGHT,
    NATIVE_TAB_BAR_BASE_HEIGHT + readBottomInset(),
  );

  return View.withFields(nativeTabBarBase, {
    elementProps: {
      items: nativeItems,
      selected: activeItem?.key,
      action: nativeAction,
      showLabels: options.showLabels ?? true,
      accessibilityLabel: options.label ?? 'Primary navigation',
      width: '100%',
      height,
      flexShrink: 0,
    },
    handlers,
  });
}

function tabBarItem<M>(h: ThemedH<M>, item: TabBarItem<M>, showLabels: boolean) {
  const { theme } = h.reads;
  const color = item.active ? theme.accentText : theme.fgMuted;
  const control = Pressable(h, {
    ...(item.onPress === undefined ? {} : { onPress: item.onPress }),
    props: { pressedStyle: { opacity: 0.8 } },
  });

  return control
    .key(item.key)
    .prop('accessible', true)
    .prop('accessibilityRole', 'tab')
    .prop('accessibilityState', { selected: item.active })
    .prop('accessibilityLabel', item.label)
    .style({
      flex: 1,
      minHeight: 50,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
      paddingVertical: 6,
      paddingHorizontal: 4,
      position: 'relative',
    })
    .children(
      item.active &&
        h.view
          .key('indicator')
          .prop('accessible', false)
          .prop('accessibilityElementsHidden', true)
          .style({
            position: 'absolute',
            top: 0,
            width: 24,
            height: 2,
            borderRadius: NativeTokens.nativeMetrics.radiusPill,
            backgroundColor: theme.accent,
          }),
      h.view
        .key('iconWrap')
        .style({
          position: 'relative',
          alignItems: 'center',
          justifyContent: 'center',
        })
        .children(
          uiIcon(h, { icon: item.icon, size: 20, color }),
          item.badge !== undefined &&
            h.view
              .key('badge')
              .style({
                position: 'absolute',
                top: -4,
                right: -10,
                minWidth: 16,
                height: 16,
                paddingHorizontal: 4,
                borderRadius: NativeTokens.nativeMetrics.radiusPill,
                backgroundColor: theme.accent,
                alignItems: 'center',
                justifyContent: 'center',
              })
              .children(
                h.text
                  .style({
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontSize: 10,
                    lineHeight: 12,
                    fontWeight: '600',
                    color: theme.onAccent,
                  })
                  .children(item.badge),
              ),
        ),
      showLabels &&
        h.text
          .key('label')
          .prop('numberOfLines', 1)
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 11,
            lineHeight: 14,
            fontWeight: item.active ? '600' : '500',
            color,
          })
          .children(item.label),
    );
}

function tabBarActionButton<M>(h: ThemedH<M>, action: TabBarAction<M>) {
  const { theme } = h.reads;
  const control = Pressable(h, {
    ...(action.onPress === undefined ? {} : { onPress: action.onPress }),
    props: { pressedStyle: { opacity: 0.85 } },
  });

  return control
    .key(action.testID ?? 'quick-actions')
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', action.label)
    .prop('testID', action.testID ?? 'quick-actions')
    .style({
      width: 44,
      height: 44,
      marginLeft: 4,
      marginRight: 12,
      alignSelf: 'center',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: NativeTokens.nativeMetrics.radiusPill,
      backgroundColor: theme.accent,
    })
    .children(uiIcon(h, { icon: action.icon, size: 20, color: theme.onAccent }));
}

/**
 * Bottom destination navigation for native screens. Uses native iOS Liquid Glass
 * `UITabBarController` via `FondNative` when available, otherwise falls back to
 * a `SafeArea` bottom bar. Owns the bottom safe-area inset, so child tab screens
 * should pass `screen(h, { insetBottom: false })`.
 */
export function tabBar<M>(h: ThemedH<M>, options: TabBarOptions<M>) {
  if (hasFondNativeTabBar()) {
    return renderNativeLiquidGlassTabBar(options);
  }

  const { theme } = h.reads;
  const showLabels = options.showLabels ?? true;
  return SafeArea(h)
    .prop('accessibilityRole', 'tablist')
    .prop('accessibilityLabel', options.label ?? 'Primary navigation')
    .style({
      backgroundColor: theme.surface,
      borderTopWidth: NativeTokens.nativeMetrics.hairline,
      borderTopColor: theme.line,
    })
    .children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'stretch',
          width: '100%',
        })
        .children(
          ...options.items.map((item) => tabBarItem(h, item, showLabels)),
          options.action !== undefined && tabBarActionButton(h, options.action),
        ),
    );
}
