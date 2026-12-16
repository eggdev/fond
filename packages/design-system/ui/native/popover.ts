import type { Parts as PopperParts } from '@repo/design-system/ui/native/internal/popper';
import { renderPopper } from '@repo/design-system/ui/native/internal/popper';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { PopoverOptions } from '@repo/design-system/ui/popover-options';
import type { View } from 'effect/ui';

/**
 * A popup of the page's own content. On a touch screen a press on the trigger
 * opens it in a modal; a tap outside it, or the back request, closes it.
 */
export function popover<M, R = never>(
  h: ThemedH<M>,
  options: PopoverOptions<M, PopperParts<M>, View.Content<M, R>>,
) {
  return renderPopper(h, 'popover', options, options.view);
}
