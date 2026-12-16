import type {
  OverlayOptions,
  OverlayParts,
  OverlaySide,
} from '@repo/design-system/ui/disclosure-options';
import type { SurfacePartOptions } from '@repo/design-system/ui/options';
import * as OverlayState from '@repo/design-system/ui/overlay-state';
import type { OverlayKind } from '@repo/design-system/ui/overlay-state';
import { button } from '@repo/design-system/ui/styles/button';
import { overlay } from '@repo/design-system/ui/styles/overlay';
import { icon } from '@repo/design-system/ui/web/icon';
import { overlayFocus } from '@repo/design-system/ui/web/internal/overlay-focus';
import { overlaySelection } from '@repo/design-system/ui/web/internal/overlay-selection.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Dialog as KitDialog } from 'effect/ui/kit';
import { X } from 'lucide';

const Control = Html.component(OverlayState.overlaySpec).make({
  init: ($) => ({ open: $.props.defaultOpen ?? false }),
  update: {
    Shown: ($) => $.model,
    SetOpen: ($, { open }) =>
      ($.props.open === undefined ? $.evolve({ open }) : $).emit(
        OverlayState.overlayEvent.Changed({ open }),
      ),
  },
  parts: (p, model) =>
    p.child(KitDialog, {
      props: {
        open: p.props.open ?? model.open,
        modal: p.props.container === 'parent' ? false : (p.props.modal ?? true),
        disablePointerDismissal: p.props.kind === 'alert' || p.props.dismissible === false,
        forceRenderBackdrop: true,
        topLayer: p.props.container !== 'parent',
      },
      onEmit: {
        RequestedOpen: () => OverlayState.overlayMessage.SetOpen({ open: true }),
        RequestedClose: ({ reason }) =>
          p.props.dismissible === false && OverlayState.overlayDismissals.has(reason)
            ? undefined
            : OverlayState.overlayMessage.SetOpen({ open: false }),
        Settled: () => {
          /* Open state already changed on the request. */
        },
      },
      parts: (kit) => kit,
    }),
});
type Element<M, T extends 'div' | 'button' | 'h2' | 'p'> = ReturnType<Html.H<M>[T]['attr']>;
export type Parts<M> = OverlayParts<
  Element<M, 'div'>,
  Element<M, 'button'>,
  Element<M, 'h2'>,
  Element<M, 'p'>
>;
export function renderOverlay<M, R>(
  h: Html.H<M>,
  kind: OverlayKind,
  options: OverlayOptions<M, Parts<M>, View.Content<M, R>>,
) {
  const loose = kind === 'alert' || kind === 'sheet';
  const props = {
    open: options.open,
    defaultOpen: options.defaultOpen,
    kind,
    modal: options.modal,
    container: options.container,
    dismissible: options.dismissible,
  };
  const inParent = options.container === 'parent';
  return Control(h, {
    key: options.key,
    props,
    onEmit: { Changed: ({ open }) => options.onOpenChange?.(open) },
    view: (kit) =>
      options.view({
        open: kit.open,
        trigger: (el = h.button) => kit.trigger(el).attr('type', 'button'),
        close: (el = h.button) => kit.close(el).attr('type', 'button'),
        title: (o = {}) =>
          kit.title(
            h.h2.class(
              stylex.props(overlay.title, loose && overlay.titleLoose).className,
              o.className,
            ),
          ),
        description: (o = {}) =>
          kit.description(h.p.class(stylex.props(overlay.description).className, o.className)),
        cancel: (o = {}) =>
          kit
            .initialFocus(kit.close(h.button))
            .attr('type', 'button')
            .class(
              stylex.props(button.base, button.outline, button.regular).className,
              o.className,
            ),
        action: (o = {}) =>
          kit
            .close(h.button)
            .attr('type', 'button')
            .class(
              stylex.props(button.base, button.primary, button.regular).className,
              o.className,
            ),
        content: (o = {}) => {
          const portal = kit.portal(h.div);
          if (!portal) {
            return;
          }
          const side: OverlaySide = o.side ?? 'right';
          const sheet = kind === 'sheet' || kind === 'drawer';
          const close = kind !== 'alert' && kind !== 'drawer' && o.showCloseButton !== false;
          const popup = kit
            .popup(
              h.div.class(
                stylex.props(
                  overlay.panel,
                  overlaySelection.panel,
                  sheet && overlay.side,
                  sheet && overlay[side],
                  sheet && o.size === 'sm' && overlay.sideSm,
                  sheet && o.size === 'lg' && overlay.sideLg,
                ).className,
                o.className,
              ),
            )
            .attr('role', kind === 'alert' ? 'alertdialog' : 'dialog')
            .attr('data-state', kit.open ? 'open' : 'closed')
            .onMount(overlayFocus({ open: kit.open }));
          return popup.forward((node) =>
            portal.children(
              kit.backdrop(
                h.div.class(stylex.props(overlay.backdrop, inParent && overlay.inParent).className),
              ),
              kit
                .viewport(
                  h.div.class(
                    stylex.props(overlay.viewport, inParent && overlay.inParent).className,
                  ),
                )
                .children(
                  node.children(
                    close &&
                      kit
                        .close(h.button)
                        .attrs({ type: 'button', 'aria-label': 'Close' })
                        .class(stylex.props(overlay.close).className)
                        .children(icon(h, { icon: X, size: 16 })),
                  ),
                ),
            ),
          );
        },
      }),
  });
}
export function header<M>(h: Html.H<M>, options: SurfacePartOptions = {}, loose = false) {
  return h.div.class(
    stylex.props(overlay.header, loose && overlay.headerLoose).className,
    options.className,
  );
}
export function footer<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.div.class(stylex.props(overlay.footer).className, options.className);
}
