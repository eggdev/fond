import type * as Native from '@effect/ui-native/Native';
import { tabsView } from '@repo/design-system/ui/native/internal/tabs-view';
import type { TabsParts } from '@repo/design-system/ui/native/internal/tabs-view';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TabsOptions } from '@repo/design-system/ui/options';
import type { View } from 'effect/ui';

export function tabs<M, R = never>(
  h: ThemedH<M>,
  options: TabsOptions<M, Native.NoTextInput<M, R>, TabsParts<M>, View.Content<M, R>>,
) {
  if ('view' in options) {
    return tabsView<M, R, TabsParts<M>>(
      h,
      options,
      options.variant === 'underline' ? 'underline' : 'default',
      (p) => p,
    );
  }
  const { tabs: items, onSelect } = options;
  return tabsView<M, R, TabsParts<M>>(
    h,
    {
      ...options,
      tabs: items.map(({ value, disabled }) => (disabled ? { value, disabled } : { value })),
      onValueChange: onSelect,
      view: (p) =>
        p.root().children(
          p.list().children(items.map((t) => p.trigger(t.value).children(t.label))),
          items.map((t) => p.content(t.value)?.children(t.content)),
        ),
    },
    'default',
    (p) => p,
    new Map(items.map((t) => [t.value, t.label] as const)),
  );
}
