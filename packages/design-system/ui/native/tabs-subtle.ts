import { tabsView } from '@repo/design-system/ui/native/internal/tabs-view';
import type { TabsParts } from '@repo/design-system/ui/native/internal/tabs-view';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TabsSubtleOptions } from '@repo/design-system/ui/tabs-options';
import type { View } from 'effect/ui';

/**
 * Tabs with a filled active tab, and a panel for each tab. A trigger takes an
 * `icon` to draw before its label. Native has no sliding pill.
 */
export function tabsSubtle<M, R = never>(
  h: ThemedH<M>,
  options: TabsSubtleOptions<M, TabsParts<M>, View.Content<M, R>>,
) {
  return tabsView<M, R, TabsParts<M>>(
    h,
    { ...options, activationMode: options.activationMode ?? 'manual' },
    'subtle',
    (p) => p,
  );
}
