import type { PopoverAlign } from '@repo/design-system/ui/popover-options';
import * as PopoverState from '@repo/design-system/ui/popover-state';
import { datePicker } from '@repo/design-system/ui/styles/date-picker';
import { popover } from '@repo/design-system/ui/styles/popover';
import * as Popper from '@repo/design-system/ui/web/internal/popper';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Popover as KitPopover } from 'effect/ui/kit';

// The pickers' popover: the design system's Popover, with shadcn's
// `w-auto p-0` content merged into the popup's own style in one
// `stylex.props` call, so it wins over the popup's width and padding.

const Control = Html.component(PopoverState.popperSpec).make({
  ...PopoverState.popperState,
  parts: (p, model) =>
    p.child(KitPopover, {
      props: {
        open: p.props.open ?? model.open,
        modal: false,
        side: 'bottom',
        align: p.props.align ?? 'center',
        sideOffset: 4,
        positionMethod: 'fixed',
        collisionPadding: 0,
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
export type PickerPopoverParts<M> = {
  readonly trigger: (
    element: Button<M>,
    options?: { readonly disabled?: boolean | undefined },
  ) => Button<M>;
  readonly content: () => Div<M> | undefined;
};

/** A popover of a picker: its trigger button and its calendar popup. */
export function pickerPopover<M, R = never>(
  h: Html.H<M>,
  options: {
    readonly key: string;
    readonly align?: PopoverAlign | undefined;
    readonly view: (parts: PickerPopoverParts<M>) => View.Content<M, R>;
  },
) {
  return Control(h, {
    key: options.key,
    props: { kind: 'popover', align: options.align },
    view: (kit) =>
      options.view({
        trigger: (element, triggerOptions = {}) =>
          kit
            .trigger({ element, disabled: triggerOptions.disabled })
            .attr('type', 'button')
            .attr('data-state', kit.open ? 'open' : 'closed'),
        content: () =>
          Popper.popperContent(h, kit, {
            className: stylex.props(popover.popup, datePicker.popup).className,
            select: true,
          }),
      }),
  });
}
