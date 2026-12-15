import type { IxModalOptions } from '@repo/design-system/ui/ix-modal-options';
import * as IxModalState from '@repo/design-system/ui/ix-modal-state';
import { ixModal as ixModalStyles } from '@repo/design-system/ui/styles/ix-modal';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixOverlaysWeb } from '@repo/design-system/ui/web/internal/ix-overlays.stylex';
import { overlayFocus } from '@repo/design-system/ui/web/internal/overlay-focus';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { constUndefined } from 'effect/Function';
import { Component, Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Dialog as KitDialog } from 'effect/ui/kit';
import { X } from 'lucide';

const selectorFocus = Mount.make(
  'IxModalInitialFocus',
  { args: { selector: Schema.String } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement) || args.selector.length === 0) {
        return Component.noop;
      }
      const frame = requestAnimationFrame(() => {
        const target = node.querySelector(args.selector);
        if (target instanceof HTMLElement) {
          target.focus();
        }
      });
      yield* Effect.addFinalizer(() => Effect.sync(() => cancelAnimationFrame(frame)));
      yield* Stream.runDrain(changes);
      return Component.noop;
    }).pipe(Effect.scoped),
);

const Control = Html.component(IxModalState.ixModalSpec).make({
  init: () => null,
  update: {
    Shown: ($) => $.model,
    DismissRequested: ($, { reason }) =>
      IxModalState.shouldDismissIxModal(reason, $.props)
        ? $.emit(IxModalState.ixModalEvent.CloseRequested())
        : $.model,
  },
  parts: (p) =>
    p.child(KitDialog, {
      props: {
        open: p.props.open,
        modal: p.props.lockScroll,
        disablePointerDismissal: !p.props.closeOnBackdrop,
        forceRenderBackdrop: true,
      },
      onEmit: {
        RequestedOpen: constUndefined,
        RequestedClose: ({ reason }) => IxModalState.ixModalMessage.DismissRequested({ reason }),
        Settled: constUndefined,
      },
      parts: (kit) => kit,
    }),
});

export function ixModal<M, R = never>(
  h: Html.H<M>,
  options: IxModalOptions<M, View.Content<M, R>>,
): View.Content<M, R> {
  const defaults = IxModalState.ixModalDefaults(options);
  const maxHeight =
    typeof defaults.maxHeight === 'number' ? `${defaults.maxHeight}px` : defaults.maxHeight;
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      open: options.open,
      closeOnEscape: defaults.closeOnEscape,
      closeOnBackdrop: defaults.closeOnBackdrop,
      lockScroll: defaults.lockScroll,
      initialFocus: defaults.initialFocus,
    },
    onEmit: {
      CloseRequested: () => options.onClose(),
    },
    view: (kit) => {
      const portal = kit.portal(h.div);
      if (!portal) {
        return h.div;
      }
      const popup = kit
        .popup(
          h.div.class(
            stylex.props(ixModalStyles.panel, ixOverlaysWeb.panelWeb, ixOverlaysWeb.pointerAuto)
              .className,
            options.className,
          ),
        )
        .attrs({
          role: 'dialog',
          'aria-modal': 'true',
          'data-slot': 'ix-modal',
          'data-state': kit.open ? 'open' : 'closed',
        })
        .style({ maxWidth: `${defaults.maxWidth}px`, maxHeight })
        .onMount(
          defaults.initialFocus.length > 0
            ? selectorFocus({ selector: defaults.initialFocus })
            : overlayFocus({ open: kit.open }),
        )
        .children(
          h.div.class(stylex.props(ixModalStyles.header).className).children(
            h.div
              .class(stylex.props(ixModalStyles.headerText).className)
              .children(
                kit
                  .title(h.h2.class(stylex.props(ixModalStyles.title).className))
                  .children(options.title),
                options.description !== undefined &&
                  kit
                    .description(h.p.class(stylex.props(ixModalStyles.description).className))
                    .children(options.description),
              ),
            defaults.showClose &&
              kit
                .close(h.button)
                .attrs({ type: 'button', 'aria-label': defaults.closeLabel })
                .class(
                  stylex.props(ixModalStyles.closeButton, ixOverlaysWeb.iconButtonWeb).className,
                )
                .children(icon(h, { icon: X, size: 14 })),
          ),
          options.children !== undefined &&
            h.div
              .class(stylex.props(ixModalStyles.body, ixOverlaysWeb.scrollBody).className)
              .children(options.children),
          options.footer !== undefined &&
            h.div.class(stylex.props(ixModalStyles.footer).className).children(options.footer),
        );
      return h.div.children(
        portal.children(
          kit.backdrop(
            h.div
              .attr('aria-hidden', 'true')
              .class(stylex.props(ixModalStyles.backdrop, ixOverlaysWeb.backdropWeb).className),
          ),
          kit
            .viewport(
              h.div.class(
                stylex.props(
                  ixModalStyles.viewport,
                  ixOverlaysWeb.fixedViewport,
                  ixOverlaysWeb.pointerNone,
                ).className,
              ),
            )
            .children(popup),
        ),
      );
    },
  });
}
