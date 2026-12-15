import type { IxStickyHeaderOptions } from '@repo/design-system/ui/ix-sticky-header-options';
import * as IxStickyHeaderState from '@repo/design-system/ui/ix-sticky-header-state';
import { ixStickyHeader as ixStickyHeaderStyles } from '@repo/design-system/ui/styles/ix-sticky-header';
import { ixScrollWeb } from '@repo/design-system/ui/web/internal/ix-scroll.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const trackStickyScroll = Mount.makeStream(
  'IxStickyHeaderTrack',
  { args: { range: Schema.Number } },
  (node: unknown) =>
    Stream.callback<typeof IxStickyHeaderState.ixStickyHeaderMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          if (!(node instanceof HTMLElement)) {
            return null;
          }
          let frame = 0;
          const emit = () => {
            frame = 0;
            Queue.offerUnsafe(
              queue,
              IxStickyHeaderState.ixStickyHeaderMessage.Scrolled({ scrollTop: node.scrollTop }),
            );
          };
          const onScroll = () => {
            if (frame !== 0) {
              return;
            }
            frame = requestAnimationFrame(emit);
          };
          node.addEventListener('scroll', onScroll, { passive: true });
          return () => {
            node.removeEventListener('scroll', onScroll);
            if (frame !== 0) {
              cancelAnimationFrame(frame);
            }
          };
        }),
        (cleanup) => Effect.sync(() => cleanup?.()),
      ),
    ),
);

const IxStickyHeaderControl = Html.component(IxStickyHeaderState.ixStickyHeaderSpec).make({
  init: () => ({ condensed: false, progress: 0 }),
  update: {
    Scrolled: ($, { scrollTop }) => {
      const progress = IxStickyHeaderState.condenseProgress(scrollTop, $.props.range);
      const condensed = progress >= 1;
      if (progress === $.model.progress && condensed === $.model.condensed) {
        return $.model;
      }
      return $.evolve({ progress, condensed });
    },
    Condensed: ($, { value }) =>
      $.model.condensed === value
        ? $.model
        : $.evolve({ condensed: value, progress: value ? 1 : 0 }),
  },
  parts: (p, model) => ({
    condensed: model.condensed,
    progress: model.progress,
    scroller: p.part('div', (div) => div.onMount(trackStickyScroll({ range: p.props.range }))),
  }),
});

export function ixStickyHeader<M, R = never>(
  h: Html.H<M>,
  options: IxStickyHeaderOptions<View.Content<M, R>>,
) {
  const { tall, short, travel, range } = IxStickyHeaderState.stickyHeaderMetrics(
    options.expandedHeight ?? 68,
    options.compactHeight ?? 48,
  );
  const maxHeight = options.maxHeight ?? 320;

  return IxStickyHeaderControl(h, {
    key: options.key,
    props: { tall, travel, range },
    view: (parts) => {
      const frame = IxStickyHeaderState.stickyHeaderFrame(parts.progress, tall, travel);
      const edgeTransform = `translateY(${frame.edgeY}px)`;
      const edgeOpacity = String(frame.edgeOpacity);
      const bigTransform = `translateY(${frame.bigY}px) scale(${frame.bigScale})`;
      const smallTransform = `translateY(${frame.smallY}px)`;

      return h.div
        .class(
          stylex.props(ixStickyHeaderStyles.card, ixScrollWeb.cardShadow).className,
          options.className,
        )
        .children(
          parts
            .scroller(
              h.div
                .key('scroller')
                .attrs({
                  tabindex: '0',
                  role: 'region',
                  'aria-label': options.title,
                })
                .style({ maxHeight: `${maxHeight}px`, scrollPaddingTop: `${short + 10}px` })
                .class(stylex.props(ixScrollWeb.scrollRegion).className),
            )
            .children(
              h.div
                .key('spacer')
                .attr('aria-hidden', 'true')
                .style({ height: `${tall}px` }),
              options.children,
              h.div
                .key('fade')
                .attr('aria-hidden', 'true')
                .class(
                  stylex.props(ixScrollWeb.pointerNone, ixScrollWeb.stickyBottomFade).className,
                ),
            ),
          h.header
            .key('header')
            .attr('data-condensed', parts.condensed ? 'true' : 'false')
            .style({ height: `${tall}px` })
            .class(stylex.props(ixStickyHeaderStyles.header, ixScrollWeb.pointerNone).className)
            .children(
              h.div
                .key('plate')
                .attr('aria-hidden', 'true')
                .style({
                  height: `${tall}px`,
                  transform: `scaleY(${frame.plateScaleY})`,
                })
                .class(stylex.props(ixStickyHeaderStyles.plate, ixScrollWeb.stickyPlate).className),
              h.div
                .key('edge-shadow')
                .attr('aria-hidden', 'true')
                .style({ opacity: edgeOpacity, transform: edgeTransform })
                .class(stylex.props(ixScrollWeb.stickyEdgeShadow).className),
              h.div
                .key('edge-fade')
                .attr('aria-hidden', 'true')
                .style({ opacity: edgeOpacity, transform: edgeTransform })
                .class(stylex.props(ixScrollWeb.stickyEdgeFade).className),
              h.div
                .key('edge-line')
                .attr('aria-hidden', 'true')
                .style({ opacity: edgeOpacity, transform: edgeTransform })
                .class(
                  stylex.props(ixStickyHeaderStyles.edgeLine, ixScrollWeb.stickyEdgeLineMotion)
                    .className,
                ),
              h.div
                .key('row')
                .class(stylex.props(ixStickyHeaderStyles.row).className)
                .children(
                  options.leading !== undefined &&
                    h.div
                      .key('leading')
                      .class(
                        stylex.props(ixStickyHeaderStyles.leading, ixScrollWeb.pointerAuto)
                          .className,
                      )
                      .children(options.leading),
                  h.div
                    .key('titles')
                    .class(stylex.props(ixStickyHeaderStyles.titles).className)
                    .children(
                      h.div
                        .key('big')
                        .style({ opacity: String(frame.bigOpacity), transform: bigTransform })
                        .class(stylex.props(ixScrollWeb.stickyBigMotion).className)
                        .children(
                          h.h2
                            .class(
                              stylex.props(ixStickyHeaderStyles.titleBig, ixScrollWeb.truncate)
                                .className,
                            )
                            .children(options.title),
                          options.subtitle !== undefined &&
                            h.p
                              .class(
                                stylex.props(ixStickyHeaderStyles.subtitle, ixScrollWeb.truncate)
                                  .className,
                              )
                              .children(options.subtitle),
                        ),
                      h.span
                        .key('small')
                        .attr('aria-hidden', 'true')
                        .style({ opacity: String(frame.smallOpacity), transform: smallTransform })
                        .class(
                          stylex.props(
                            ixStickyHeaderStyles.titleSmall,
                            ixScrollWeb.truncate,
                            ixScrollWeb.stickySmallMotion,
                          ).className,
                        )
                        .children(options.title),
                    ),
                  options.actions !== undefined &&
                    h.div
                      .key('actions')
                      .class(
                        stylex.props(ixStickyHeaderStyles.actions, ixScrollWeb.pointerAuto)
                          .className,
                      )
                      .children(options.actions),
                ),
            ),
        );
    },
  });
}
