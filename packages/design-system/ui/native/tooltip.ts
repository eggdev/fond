import type { Parts as PopperParts } from '@repo/design-system/ui/native/internal/popper';
import { renderPopper } from '@repo/design-system/ui/native/internal/popper';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  TooltipOptions,
  TooltipProviderOptions,
} from '@repo/design-system/ui/popover-options';
import type { View } from 'effect/ui';

/**
 * A short label for a button. A touch screen has no hover, so a long press on
 * the button shows it in a modal; a tap outside it hides it.
 */
export function tooltip<M, R = never>(
  h: ThemedH<M>,
  options: TooltipOptions<M, PopperParts<M>, View.Content<M, R>>,
) {
  return renderPopper(h, 'tooltip', options, options.view);
}

/** Native tooltips have no hover delay to share, so the provider draws only its view. */
export function tooltipProvider<M, Content>(
  _h: ThemedH<M>,
  options: TooltipProviderOptions<Content>,
): Content {
  return options.view();
}
