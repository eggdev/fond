import type { IxHideOnScrollOptions } from '@repo/design-system/ui/ix-hide-on-scroll-options';
import * as IxHideOnScrollState from '@repo/design-system/ui/ix-hide-on-scroll-state';
import { ixHideOnScroll as ixHideOnScrollStyles } from '@repo/design-system/ui/styles/ix-hide-on-scroll';
import { ixScrollWeb } from '@repo/design-system/ui/web/internal/ix-scroll.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const watchHideScroll = Mount.makeStream(
  'IxHideOnScrollWatch',
  { args: { topGuard: Schema.Number } },
  (node: unknown) =>
    Stream.callback<typeof IxHideOnScrollState.ixHideOnScrollMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          if (!(node instanceof HTMLElement)) {
            return null;
          }
          let frame = 0;
          const report = () => {
            frame = 0;
            Queue.offerUnsafe(
              queue,
              IxHideOnScrollState.ixHideOnScrollMessage.Scrolled({
                scrollTop: node.scrollTop,
                maxScroll: Math.max(0, node.scrollHeight - node.clientHeight),
              }),
            );
          };
          const schedule = () => {
            if (frame !== 0) {
              return;
            }
            frame = requestAnimationFrame(report);
          };
          report();
          node.addEventListener('scroll', schedule, { passive: true });
          window.addEventListener('resize', schedule);
          const observer =
            typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
          observer?.observe(node);
          return () => {
            node.removeEventListener('scroll', schedule);
            window.removeEventListener('resize', schedule);
            observer?.disconnect();
            if (frame !== 0) {
              cancelAnimationFrame(frame);
            }
          };
        }),
        (cleanup) => Effect.sync(() => cleanup?.()),
      ),
    ),
);

const IxHideOnScrollControl = Html.component(IxHideOnScrollState.ixHideOnScrollSpec).make({
  init: () => ({ hidden: false, atTop: true, focusWithin: false, lastY: 0, accum: 0 }),
  update: {
    Scrolled: ($, sample) => {
      const next = IxHideOnScrollState.stepIxHideOnScroll($.model, $.props, sample);
      if (
        next.hidden === $.model.hidden &&
        next.atTop === $.model.atTop &&
        next.lastY === $.model.lastY &&
        next.accum === $.model.accum
      ) {
        return $.model;
      }
      const changed = next.hidden !== $.model.hidden;
      const evolved = $.evolve({
        hidden: next.hidden,
        atTop: next.atTop,
        lastY: next.lastY,
        accum: next.accum,
      });
      return changed
        ? evolved.emit(
            IxHideOnScrollState.ixHideOnScrollEvents.HiddenChanged({ hidden: next.hidden }),
          )
        : evolved;
    },
    FocusedWithin: ($) => {
      const wasHidden = $.model.hidden;
      const evolved = $.evolve({ focusWithin: true, hidden: false, accum: 0 });
      return wasHidden
        ? evolved.emit(IxHideOnScrollState.ixHideOnScrollEvents.HiddenChanged({ hidden: false }))
        : evolved;
    },
    BlurredWithin: ($) => $.evolve({ focusWithin: false }),
  },
  parts: (p, model) => ({
    hidden: model.hidden,
    atTop: model.atTop,
    bar: p.part('div', (div) =>
      div
        .on('focusin', IxHideOnScrollState.ixHideOnScrollMessage.FocusedWithin())
        .on('focusout', IxHideOnScrollState.ixHideOnScrollMessage.BlurredWithin()),
    ),
    region: p.part('div', (div) => div.onMount(watchHideScroll({ topGuard: p.props.topGuard }))),
  }),
});

export function ixHideOnScroll<M, R = never>(
  h: Html.H<M>,
  options: IxHideOnScrollOptions<M, View.Content<M, R>>,
) {
  const barHeight = options.barHeight ?? 44;
  const maxHeight = options.maxHeight ?? 320;
  const label = options.label ?? 'Scrollable content';

  return IxHideOnScrollControl(h, {
    key: options.key,
    props: {
      hideAfter: options.hideAfter ?? 14,
      revealAfter: options.revealAfter ?? 10,
      topGuard: options.topGuard ?? 24,
      pinned: options.pinned ?? false,
    },
    onEmit: {
      HiddenChanged: ({ hidden }) => options.onHiddenChange?.(hidden),
    },
    view: (parts) =>
      h.div
        .class(
          stylex.props(ixHideOnScrollStyles.card, ixScrollWeb.cardShadow).className,
          options.className,
        )
        .children(
          parts
            .bar(
              h.div
                .key('bar')
                .attr('data-hidden', parts.hidden ? 'true' : 'false')
                .style({
                  height: `${barHeight}px`,
                  transform: parts.hidden ? `translateY(${-barHeight}px)` : 'translateY(0px)',
                })
                .class(stylex.props(ixHideOnScrollStyles.bar, ixScrollWeb.hideBarMotion).className),
            )
            .children(
              options.bar,
              h.span
                .key('line')
                .attr('aria-hidden', 'true')
                .style({ opacity: parts.atTop ? '0' : '1' })
                .class(
                  stylex.props(
                    ixHideOnScrollStyles.line,
                    ixScrollWeb.pointerNone,
                    ixScrollWeb.hideLineMotion,
                  ).className,
                ),
            ),
          parts
            .region(
              h.div
                .key('region')
                .attrs({
                  tabindex: '0',
                  role: 'region',
                  'aria-label': label,
                })
                .style({ maxHeight: `${maxHeight}px`, scrollPaddingTop: `${barHeight + 8}px` })
                .class(stylex.props(ixScrollWeb.scrollRegion).className),
            )
            .children(
              h.div
                .key('spacer')
                .attr('aria-hidden', 'true')
                .style({ height: `${barHeight}px` }),
              h.div
                .key('top-fade')
                .attr('aria-hidden', 'true')
                .class(stylex.props(ixScrollWeb.pointerNone, ixScrollWeb.hideTopFade).className),
              options.children,
              h.div
                .key('bottom-fade')
                .attr('aria-hidden', 'true')
                .class(stylex.props(ixScrollWeb.pointerNone, ixScrollWeb.hideBottomFade).className),
            ),
        ),
  });
}
