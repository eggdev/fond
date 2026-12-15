import type { SwipeRowOptions } from '@repo/design-system/ui/swipe-row-options';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

/**
 * Web counterpart for `swipeRow`. Touch swipe actions are native-only;
 * web surfaces expose equivalent click and keyboard actions on the row or detail pane.
 */
export function swipeRow<M, R = never>(
  h: Html.H<M>,
  options: SwipeRowOptions<M, View.Input<M, R>>,
) {
  return h.div.key(options.key).children(options.children);
}
