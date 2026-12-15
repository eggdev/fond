import type { IxDrawerOptions } from '@repo/design-system/ui/ix-drawer-options';
import * as IxDrawerState from '@repo/design-system/ui/ix-drawer-state';
import { ixDrawer as ixDrawerStyles } from '@repo/design-system/ui/styles/ix-drawer';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixOverlaysWeb } from '@repo/design-system/ui/web/internal/ix-overlays.stylex';
import * as stylex from '@stylexjs/stylex';
import { constUndefined } from 'effect/Function';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Dialog as KitDialog } from 'effect/ui/kit';
import { X } from 'lucide';

const Control = Html.component(IxDrawerState.ixDrawerSpec).make({
  init: () => ({ dragOffset: 0, dragging: false }),
  update: {
    Shown: ($) => $.model,
    DismissRequested: ($, { reason }) =>
      IxDrawerState.shouldDismissIxDrawerReason(reason, $.props.dismissOnScrimClick)
        ? $.evolve({ dragOffset: 0, dragging: false }).emit(
            IxDrawerState.ixDrawerEvent.OpenChanged({ open: false }),
          )
        : $.model,
    DragMove: ($, { delta }) =>
      $.evolve({
        dragOffset: IxDrawerState.clampIxDrawerDrag($.props.side, delta),
        dragging: true,
      }),
    DragEnd: ($, { delta, velocity }) => {
      const dismiss = IxDrawerState.shouldDismissIxDrawerDrag(
        $.props.side,
        delta,
        velocity,
        $.props.width,
      );
      const next = $.evolve({ dragOffset: 0, dragging: false });
      return dismiss ? next.emit(IxDrawerState.ixDrawerEvent.OpenChanged({ open: false })) : next;
    },
    DragCancel: ($) => $.evolve({ dragOffset: 0, dragging: false }),
  },
  parts: (p, model) =>
    p.child(KitDialog, {
      props: {
        open: p.props.open,
        modal: p.props.modal,
        disablePointerDismissal: !p.props.dismissOnScrimClick,
        forceRenderBackdrop: true,
      },
      onEmit: {
        RequestedOpen: constUndefined,
        RequestedClose: ({ reason }) => IxDrawerState.ixDrawerMessage.DismissRequested({ reason }),
        Settled: constUndefined,
      },
      parts: (kit) => ({ kit, dragOffset: model.dragOffset, dragging: model.dragging }),
    }),
});

export function ixDrawer<M, R = never>(
  h: Html.H<M>,
  options: IxDrawerOptions<M, View.Content<M, R>>,
): View.Content<M, R> {
  const defaults = IxDrawerState.ixDrawerDefaults(options);
  const hintId = h.id('ix-drawer-hint', options.key ?? '');
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      open: options.open,
      side: defaults.side,
      width: defaults.width,
      modal: defaults.modal,
      dismissOnScrimClick: defaults.dismissOnScrimClick,
    },
    onEmit: {
      OpenChanged: ({ open }) => options.onOpenChange(open),
    },
    view: ({ kit, dragOffset, dragging }) => {
      const portal = kit.portal(h.div);
      if (!portal) {
        return h.div;
      }
      const viewportStyle =
        defaults.container === 'viewport'
          ? ixOverlaysWeb.fixedViewport
          : ixOverlaysWeb.parentViewport;
      const opacity = IxDrawerState.ixDrawerScrimOpacity(dragOffset, defaults.width);
      const popup = kit
        .popup(
          h.div.class(
            stylex.props(
              ixDrawerStyles.panel,
              ixDrawerStyles[defaults.side],
              ixOverlaysWeb.panelWeb,
              ixOverlaysWeb.pointerAuto,
            ).className,
            options.className,
          ),
        )
        .attrs({
          role: 'dialog',
          'aria-modal': `${defaults.modal}`,
          'aria-describedby': hintId,
          'data-slot': 'ix-drawer',
          'data-side': defaults.side,
          'data-state': kit.open ? 'open' : 'closed',
        })
        .style({
          width: `${defaults.width}px`,
          maxWidth: 'calc(100% - 40px)',
          transform: dragOffset === 0 ? undefined : `translateX(${dragOffset}px)`,
        })
        .children(
          h.header
            .class(
              stylex.props(
                ixDrawerStyles.header,
                dragging ? ixOverlaysWeb.drawerHeaderDragging : ixOverlaysWeb.drawerHeaderWeb,
              ).className,
            )
            .children(
              h.div
                .class(stylex.props(ixDrawerStyles.headerText).className)
                .children(
                  kit
                    .title(h.h2.class(stylex.props(ixDrawerStyles.title).className))
                    .children(options.title),
                  options.description !== undefined &&
                    kit
                      .description(h.p.class(stylex.props(ixDrawerStyles.description).className))
                      .children(options.description),
                ),
              kit
                .close(h.button)
                .attrs({ type: 'button', 'aria-label': defaults.closeLabel })
                .class(
                  stylex.props(ixDrawerStyles.closeButton, ixOverlaysWeb.iconButtonWeb).className,
                )
                .children(icon(h, { icon: X, size: 14 })),
            ),
          h.div
            .class(stylex.props(ixDrawerStyles.body, ixOverlaysWeb.scrollBody).className)
            .children(options.children),
          options.footer !== undefined &&
            h.div.class(stylex.props(ixDrawerStyles.footer).className).children(options.footer),
          h.span
            .attr('id', hintId)
            .class(stylex.props(ixOverlaysWeb.srOnly).className)
            .children('Press Escape to close this panel, or drag its handle toward the edge.'),
        );
      return h.div.children(
        portal.children(
          kit.backdrop(
            h.div
              .attr('aria-hidden', 'true')
              .class(stylex.props(ixDrawerStyles.backdrop, ixOverlaysWeb.backdropWeb).className)
              .style({ opacity: String(opacity) }),
          ),
          kit
            .viewport(
              h.div.class(
                stylex.props(ixDrawerStyles.root, viewportStyle, ixOverlaysWeb.pointerNone)
                  .className,
              ),
            )
            .children(popup),
        ),
      );
    },
  });
}
