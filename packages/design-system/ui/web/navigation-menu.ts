import type { NavigationMenuOptions } from '@repo/design-system/ui/navigation-menu-options';
import { renderNavigationMenu } from '@repo/design-system/ui/web/internal/navigation-menu-view';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

type Anchor<M> = ReturnType<Html.H<M>['a']['attr']>;

/**
 * A navigation landmark whose triggers open panels of links, shown one at a
 * time in a viewport under the list. Hovering a trigger opens its panel after
 * `delayDuration`; while one is open, another opens at once. A press toggles,
 * Escape and a press outside close, and the arrow keys, Home and End move
 * focus, with ArrowDown from the open trigger entering its panel.
 */
export function navigationMenu<M, R = never>(
  h: Html.H<M>,
  options: NavigationMenuOptions<M, Anchor<M>, View.Content<M, R>>,
) {
  return renderNavigationMenu<M, R>(h, options, true);
}
