import { Pressable, SafeArea } from '@effect/ui-native/kit';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TabBarItem, TabBarOptions } from '@repo/design-system/ui/tab-bar-options';

function tabBarItem<M>(h: ThemedH<M>, item: TabBarItem<M>) {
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
      uiIcon(h, { icon: item.icon, size: 20, color }),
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

/**
 * Bottom destination navigation for native screens. Owns the bottom safe-area
 * inset via `SafeArea`, so child tab screens should pass `screen(h, { insetBottom: false })`.
 */
export function tabBar<M>(h: ThemedH<M>, options: TabBarOptions<M>) {
  const { theme } = h.reads;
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
        .children(options.items.map((item) => tabBarItem(h, item))),
    );
}
