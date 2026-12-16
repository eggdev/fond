import type {
  TooltipOpenState,
  TooltipOptions,
  TooltipParts,
  TooltipProviderOptions,
} from '@repo/design-system/ui/popover-options';
import { tooltip as styles } from '@repo/design-system/ui/styles/tooltip';
import * as Popper from '@repo/design-system/ui/web/internal/popper';
import { TooltipControl } from '@repo/design-system/ui/web/internal/tooltip-control';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { TooltipProvider as KitTooltipProvider } from 'effect/ui/kit';

type Div<M> = ReturnType<Html.H<M>['div']['attr']>;
type Button<M> = ReturnType<Html.H<M>['button']['attr']>;
export type Parts<M> = TooltipParts<Div<M>, Button<M>>;

/** Focus, or a provider's skip window, opens a tooltip `instant-open`; the hover delay `delayed-open`. */
function openState(open: boolean, instant: string | undefined): TooltipOpenState {
  if (!open) {
    return 'closed';
  }
  return instant === 'focus' || instant === 'delay' ? 'instant-open' : 'delayed-open';
}

/**
 * A short label for a button, shown while it is hovered or has keyboard focus.
 * The pointer resting on the button for `delayDuration` opens it; Escape, a
 * press and the pointer leaving close it. Inside a `TooltipProvider`, a
 * tooltip that opens soon after another closed skips its delay.
 */
export function tooltip<M, R = never>(
  h: Html.H<M>,
  options: TooltipOptions<M, Parts<M>, View.Content<M, R>>,
) {
  const { key, view, onOpenChange, delayDuration, ...props } = options;
  return TooltipControl(h, {
    key,
    props: { ...props, openDelay: delayDuration },
    onEmit: { Changed: ({ open }) => onOpenChange?.(open) },
    view: (kit) => {
      const state = openState(kit.open, kit.popup(h.div).elementAttrs['data-instant']);
      return view({
        open: kit.open,
        state,
        trigger: (element = h.button) =>
          kit
            .trigger(element)
            .attr('data-state', state)
            .attr('aria-describedby', kit.open ? kit.contentId : undefined),
        content: (contentOptions = {}) => {
          const slow = contentOptions.slow === true;
          const popup = kit
            .popup(
              h.div.class(
                stylex.props(styles.popup).className,
                Popper.motionClass(kit.open, kit.side, kit.align, slow),
                contentOptions.className,
              ),
            )
            .attrs({ id: kit.contentId, role: 'tooltip', 'data-state': state });
          return kit
            .trackExit(popup, kit.open)
            .forward((node) =>
              kit
                .positioner(
                  h.div
                    .class(Popper.positionerClass(slow ? 'slow' : 'quick'))
                    .onMount(Popper.SnapToPixel()),
                )
                .children(node),
            );
        },
      });
    },
  });
}

/**
 * Groups the tooltips in its view: once one has opened, the next opens at once
 * until `skipDelayDuration` after the last one closed.
 */
export function tooltipProvider<M, R = never>(
  h: Html.H<M>,
  options: TooltipProviderOptions<View.Content<M, R>>,
) {
  return KitTooltipProvider(h, {
    props: { timeout: options.skipDelayDuration ?? 300 },
    view: options.view,
  });
}
