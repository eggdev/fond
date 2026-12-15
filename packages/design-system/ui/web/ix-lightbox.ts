import type { IxLightboxOptions } from '@repo/design-system/ui/ix-lightbox-options';
import * as IxLightboxState from '@repo/design-system/ui/ix-lightbox-state';
import { ixLightbox as ixLightboxStyles } from '@repo/design-system/ui/styles/ix-lightbox';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixOverlaysWeb } from '@repo/design-system/ui/web/internal/ix-overlays.stylex';
import * as stylex from '@stylexjs/stylex';
import { constUndefined } from 'effect/Function';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Dialog as KitDialog } from 'effect/ui/kit';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide';

const Control = Html.component(IxLightboxState.ixLightboxSpec).make({
  init: ($) => ({
    index: IxLightboxState.clampLightboxIndex($.props.index ?? $.props.defaultIndex, $.props.count),
    scale: 1,
  }),
  update: {
    Shown: ($) => $.model,
    DismissRequested: ($, { reason }) => {
      if (reason === 'escape-key' && $.model.scale > 1.05) {
        return $.evolve({ scale: 1 });
      }
      return $.evolve({ scale: 1 }).emit(IxLightboxState.ixLightboxEvent.Closed());
    },
    Close: ($) => $.evolve({ scale: 1 }).emit(IxLightboxState.ixLightboxEvent.Closed()),
    Prev: ($) => {
      const current = IxLightboxState.clampLightboxIndex(
        $.props.index ?? $.model.index,
        $.props.count,
      );
      const next = IxLightboxState.stepLightboxIndex(current, -1, $.props.count, $.props.loop);
      if (next === current) {
        return $.model;
      }
      return (
        $.props.index === undefined ? $.evolve({ index: next, scale: 1 }) : $.evolve({ scale: 1 })
      ).emit(IxLightboxState.ixLightboxEvent.IndexChanged({ index: next }));
    },
    Next: ($) => {
      const current = IxLightboxState.clampLightboxIndex(
        $.props.index ?? $.model.index,
        $.props.count,
      );
      const next = IxLightboxState.stepLightboxIndex(current, 1, $.props.count, $.props.loop);
      if (next === current) {
        return $.model;
      }
      return (
        $.props.index === undefined ? $.evolve({ index: next, scale: 1 }) : $.evolve({ scale: 1 })
      ).emit(IxLightboxState.ixLightboxEvent.IndexChanged({ index: next }));
    },
    ToggleZoom: ($) =>
      $.evolve({ scale: IxLightboxState.toggleLightboxScale($.model.scale, $.props.maxScale) }),
    ZoomIn: ($) =>
      $.evolve({
        scale: IxLightboxState.clampLightboxScale(
          $.model.scale * IxLightboxState.IX_LIGHTBOX_ZOOM_STEP,
          $.props.maxScale,
        ),
      }),
    ZoomOut: ($) =>
      $.evolve({
        scale: IxLightboxState.clampLightboxScale(
          $.model.scale / IxLightboxState.IX_LIGHTBOX_ZOOM_STEP,
          $.props.maxScale,
        ),
      }),
    ResetZoom: ($) => $.evolve({ scale: 1 }),
  },
  parts: (p, model) => {
    const activeIndex = IxLightboxState.clampLightboxIndex(
      p.props.index ?? model.index,
      p.props.count,
    );
    return p.child(KitDialog, {
      props: {
        open: p.props.open,
        modal: true,
        forceRenderBackdrop: true,
      },
      onEmit: {
        RequestedOpen: constUndefined,
        RequestedClose: ({ reason }) =>
          IxLightboxState.ixLightboxMessage.DismissRequested({ reason }),
        Settled: constUndefined,
      },
      parts: (kit) => ({
        kit,
        activeIndex,
        scale: model.scale,
        prevButton: p.part('button', (b) =>
          b.on('click', IxLightboxState.ixLightboxMessage.Prev()),
        ),
        nextButton: p.part('button', (b) =>
          b.on('click', IxLightboxState.ixLightboxMessage.Next()),
        ),
        zoom: p.part('button', (b) =>
          b.on('click', IxLightboxState.ixLightboxMessage.ToggleZoom()),
        ),
        stage: p.part('div', (b) =>
          b.on('dblclick', IxLightboxState.ixLightboxMessage.ToggleZoom()).on(
            'keydown',
            (event: {
              readonly key: string;
            }): typeof IxLightboxState.ixLightboxMessage.Type | undefined => {
              if (event.key === 'ArrowLeft') {
                return IxLightboxState.ixLightboxMessage.Prev();
              }
              if (event.key === 'ArrowRight') {
                return IxLightboxState.ixLightboxMessage.Next();
              }
              if (event.key === '+' || event.key === '=') {
                return IxLightboxState.ixLightboxMessage.ZoomIn();
              }
              if (event.key === '-' || event.key === '_') {
                return IxLightboxState.ixLightboxMessage.ZoomOut();
              }
              return event.key === '0' ? IxLightboxState.ixLightboxMessage.ResetZoom() : undefined;
            },
            { preventDefault: true },
          ),
        ),
      }),
    });
  },
});

export function ixLightbox<M>(h: Html.H<M>, options: IxLightboxOptions<M>): View.Content<M> {
  const items = IxLightboxState.ixLightboxItems(options);
  const defaults = IxLightboxState.ixLightboxDefaults(options);
  const hintId = h.id('ix-lightbox-hint', options.key ?? '');
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      open: options.open,
      count: items.length,
      index: options.index,
      defaultIndex: defaults.defaultIndex,
      loop: defaults.loop,
      maxScale: defaults.maxScale,
    },
    onEmit: {
      Closed: () => options.onClose(),
      IndexChanged: ({ index }) => options.onIndexChange?.(index),
    },
    view: ({ kit, activeIndex, scale, prevButton, nextButton, zoom, stage }) => {
      const portal = kit.portal(h.div);
      const item = items[activeIndex];
      if (!portal || !item) {
        return h.div;
      }
      const zoomed = scale > 1.05;
      const multiple = items.length > 1;
      const canPrev = IxLightboxState.canStepLightbox(activeIndex, -1, items.length, defaults.loop);
      const canNext = IxLightboxState.canStepLightbox(activeIndex, 1, items.length, defaults.loop);
      const popup = kit
        .popup(
          h.div.class(
            stylex.props(
              ixLightboxStyles.root,
              ixOverlaysWeb.fixedViewport,
              ixOverlaysWeb.pointerAuto,
            ).className,
            options.className,
          ),
        )
        .attrs({
          role: 'dialog',
          'aria-modal': 'true',
          'aria-describedby': hintId,
          'data-slot': 'ix-lightbox',
          'data-state': kit.open ? 'open' : 'closed',
        })
        .children(
          stage(h.div)
            .attrs({ tabindex: '0', role: 'group' })
            .class(stylex.props(ixLightboxStyles.stage, ixOverlaysWeb.lightboxStageWeb).className)
            .children(
              h.div.class(stylex.props(ixLightboxStyles.imageFrame).className).children(
                h.img
                  .attr('decoding', 'async')
                  .attrs({
                    src: item.src,
                    alt: item.alt,
                    width: item.width === undefined ? undefined : String(item.width),
                    height: item.height === undefined ? undefined : String(item.height),
                    draggable: 'false',
                  })
                  .class(stylex.props(ixOverlaysWeb.lightboxImage).className)
                  .style({ transform: scale === 1 ? undefined : `scale(${scale})` }),
              ),
            ),
          h.div
            .class(stylex.props(ixLightboxStyles.chrome, ixOverlaysWeb.pointerNone).className)
            .children(
              h.div
                .class(stylex.props(ixLightboxStyles.caption, ixOverlaysWeb.pointerAuto).className)
                .children(
                  kit
                    .title(h.h2.class(stylex.props(ixLightboxStyles.captionText).className))
                    .children(item.caption ?? item.alt),
                  multiple &&
                    h.span
                      .class(stylex.props(ixLightboxStyles.counterText).className)
                      .children(`${activeIndex + 1} / ${items.length}`),
                ),
              h.div
                .class(stylex.props(ixLightboxStyles.controls, ixOverlaysWeb.pointerAuto).className)
                .children(
                  multiple &&
                    prevButton(h.button)
                      .attrs({ type: 'button', 'aria-label': defaults.prevLabel })
                      .disabled(!canPrev)
                      .class(
                        stylex.props(
                          ixLightboxStyles.chromeButton,
                          ixOverlaysWeb.chromeButtonWeb,
                          !canPrev && ixLightboxStyles.chromeButtonDisabled,
                        ).className,
                      )
                      .children(icon(h, { icon: ChevronLeft, size: 15 })),
                  multiple &&
                    nextButton(h.button)
                      .attrs({ type: 'button', 'aria-label': defaults.nextLabel })
                      .disabled(!canNext)
                      .class(
                        stylex.props(
                          ixLightboxStyles.chromeButton,
                          ixOverlaysWeb.chromeButtonWeb,
                          !canNext && ixLightboxStyles.chromeButtonDisabled,
                        ).className,
                      )
                      .children(icon(h, { icon: ChevronRight, size: 15 })),
                  zoom(h.button)
                    .attrs({
                      type: 'button',
                      'aria-label': zoomed ? 'Zoom out' : 'Zoom in',
                    })
                    .class(
                      stylex.props(ixLightboxStyles.chromeButton, ixOverlaysWeb.chromeButtonWeb)
                        .className,
                    )
                    .children(icon(h, { icon: zoomed ? ZoomOut : ZoomIn, size: 15 })),
                  kit
                    .close(h.button)
                    .attrs({ type: 'button', 'aria-label': defaults.closeLabel })
                    .class(
                      stylex.props(ixLightboxStyles.chromeButton, ixOverlaysWeb.chromeButtonWeb)
                        .className,
                    )
                    .children(icon(h, { icon: X, size: 15 })),
                ),
            ),
          h.p
            .attr('id', hintId)
            .class(stylex.props(ixOverlaysWeb.srOnly).className)
            .children(
              'Use left and right arrows to navigate, plus and minus to zoom, zero to reset, and Escape to close.',
            ),
          h.p
            .attr('role', 'status')
            .class(stylex.props(ixOverlaysWeb.srOnly).className)
            .children(`Zoom ${scale.toFixed(1)} times`),
        );
      return h.div.children(
        portal.children(
          kit.backdrop(
            h.div
              .attr('aria-hidden', 'true')
              .class(stylex.props(ixLightboxStyles.backdrop, ixOverlaysWeb.backdropWeb).className),
          ),
          kit.viewport(h.div).children(popup),
        ),
      );
    },
  });
}
