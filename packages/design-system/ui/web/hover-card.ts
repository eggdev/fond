import type { HoverCardOptions, HoverCardParts } from '@repo/design-system/ui/popover-options';
import { hoverCard as styles } from '@repo/design-system/ui/styles/hover-card';
import { HoverCardControl } from '@repo/design-system/ui/web/internal/hover-card-control';
import * as Popper from '@repo/design-system/ui/web/internal/popper';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

type Div<M> = ReturnType<Html.H<M>['div']['attr']>;
type Link<M> = ReturnType<Html.H<M>['a']['attr']>;
export type Parts<M> = HoverCardParts<Div<M>, Link<M>>;

/**
 * A card that previews what a link leads to. The pointer resting on the link,
 * or focus on it, opens the card after `openDelay`; leaving the link and the
 * card, or Escape, closes it after `closeDelay`.
 */
export function hoverCard<M, R = never>(
  h: Html.H<M>,
  options: HoverCardOptions<M, Parts<M>, View.Content<M, R>>,
) {
  const { key, view, onOpenChange, ...props } = options;
  const delay = options.openDelay ?? 700;
  const closeDelay = options.closeDelay ?? 300;
  return HoverCardControl(h, {
    key,
    props,
    onEmit: { Changed: ({ open }) => onOpenChange?.(open) },
    view: (kit) =>
      view({
        open: kit.open,
        trigger: (element = h.a) =>
          kit
            .focusOpen(kit.trigger({ element, delay, closeDelay }))
            .attr('data-state', kit.open ? 'open' : 'closed'),
        content: (contentOptions = {}) =>
          Popper.popperContent(h, kit, {
            className: stylex.props(styles.popup).className,
            extra: contentOptions.className,
            width: contentOptions.width,
          }),
      }),
  });
}
