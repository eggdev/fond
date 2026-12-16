import type { PopoverOptions, PopoverParts } from '@repo/design-system/ui/popover-options';
import * as PopoverState from '@repo/design-system/ui/popover-state';
import { popover as styles } from '@repo/design-system/ui/styles/popover';
import * as Popper from '@repo/design-system/ui/web/internal/popper';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Popover as KitPopover } from 'effect/ui/kit';

const Control = Html.component(PopoverState.popperSpec).make({
  ...PopoverState.popperState,
  parts: (p, model) =>
    p.child(KitPopover, {
      props: {
        open: p.props.open ?? model.open,
        modal: p.props.modal ?? false,
        side: p.props.side ?? 'bottom',
        align: p.props.align ?? 'center',
        sideOffset: p.props.sideOffset ?? 4,
        alignOffset: p.props.alignOffset,
        positionMethod: 'fixed',
        collisionPadding: p.props.collisionPadding ?? 0,
      },
      onEmit: {
        RequestedOpen: () => PopoverState.popperMessage.SetOpen({ open: true }),
        RequestedClose: () => PopoverState.popperMessage.SetOpen({ open: false }),
        Settled: () => {
          /* Open state already changed on the request. */
        },
      },
      parts: (kit) => kit,
    }),
});

type Div<M> = ReturnType<Html.H<M>['div']['attr']>;
type Button<M> = ReturnType<Html.H<M>['button']['attr']>;
export type Parts<M> = PopoverParts<Div<M>, Button<M>>;

/**
 * A popup of the page's own content, anchored to a button. A press on the
 * button opens it; Escape and a press outside close it, and focus goes back
 * to the button. `side`, `align` and the offsets place it, and it flips and
 * shifts to stay on screen.
 */
export function popover<M, R = never>(
  h: Html.H<M>,
  options: PopoverOptions<M, Parts<M>, View.Content<M, R>>,
) {
  const { key, view, onOpenChange, ...props } = options;
  return Control(h, {
    key,
    props: { kind: 'popover', ...props },
    onEmit: { Changed: ({ open }) => onOpenChange?.(open) },
    view: (kit) =>
      view({
        open: kit.open,
        trigger: (element = h.button, triggerOptions = {}) =>
          kit
            .trigger({ element, disabled: triggerOptions.disabled })
            .attr('type', 'button')
            .attr('data-state', kit.open ? 'open' : 'closed'),
        content: (contentOptions = {}) =>
          Popper.popperContent(h, kit, {
            className: stylex.props(styles.popup).className,
            extra: contentOptions.className,
            width: contentOptions.width,
            arrow: contentOptions.arrow,
            select: true,
          }),
      }),
  });
}
