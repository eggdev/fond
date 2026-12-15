import type { Parts as PopperParts } from '@repo/design-system/ui/native/internal/popper';
import { renderPopper } from '@repo/design-system/ui/native/internal/popper';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { HoverCardOptions } from '@repo/design-system/ui/popover-options';
import type { View } from 'effect/ui';

/**
 * A card that previews what a link leads to. A touch screen has no hover, so a
 * long press on the link opens the card in a modal; a tap outside it closes it.
 */
export function hoverCard<M, R = never>(
  h: ThemedH<M>,
  options: HoverCardOptions<M, PopperParts<M>, View.Content<M, R>>,
) {
  return renderPopper(h, 'hover-card', options, options.view);
}
