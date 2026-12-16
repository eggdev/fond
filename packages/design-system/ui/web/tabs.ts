import type { TabsOptions } from '@repo/design-system/ui/options';
import type { TabsParts } from '@repo/design-system/ui/web/internal/tabs-view';
import { tabsView } from '@repo/design-system/ui/web/internal/tabs-view';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export function tabs<M, R = never>(
  h: Html.H<M>,
  options: TabsOptions<M, View.Content<M, R>, TabsParts<M>, View.Content<M, R>>,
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
  );
}
