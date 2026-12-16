import type { ScrollFadeListOptions } from '@repo/design-system/ui/scroll-fade-list-options';
import * as ScrollFadeListState from '@repo/design-system/ui/scroll-fade-list-state';
import { scrollFadeList as scrollFadeListStyles } from '@repo/design-system/ui/styles/micro-craft';
import { microCraftWeb } from '@repo/design-system/ui/web/internal/micro-craft.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

/** Reports the size of the scrolling area and of its content, when either changes. */
const watchSize = Mount.makeStream(
  'ScrollFadeListSize',
  { args: { count: Schema.Number } },
  (node: unknown, _first, changes) =>
    Stream.callback<typeof ScrollFadeListState.scrollFadeListMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        let frame = 0;
        const report = () => {
          frame = 0;
          Queue.offerUnsafe(
            queue,
            ScrollFadeListState.scrollFadeListMessage.Resized({
              content: node.scrollHeight,
              view: node.clientHeight,
            }),
          );
        };
        const schedule = () => {
          if (frame === 0) {
            frame = requestAnimationFrame(report);
          }
        };
        report();
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
        observer?.observe(node);
        if (node.firstElementChild !== null) {
          observer?.observe(node.firstElementChild);
        }
        yield* Effect.forkScoped(Stream.runForEach(changes, () => Effect.sync(schedule)));
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            observer?.disconnect();
            cancelAnimationFrame(frame);
          }),
        );
      }),
    ),
);

const ScrollFadeListControl = Html.component(ScrollFadeListState.scrollFadeListSpec).make({
  init: () => ScrollFadeListState.scrollFadeListInit(),
  update: {
    Scrolled: ($, { top, content, view }) => $.evolve({ top, content, view }),
    Resized: ($, { content, view }) =>
      content === $.model.content && view === $.model.view ? $.model : $.evolve({ content, view }),
  },
  parts: (p, model) => ({
    ...ScrollFadeListState.deriveScrollFadeList(p.props, model),
    viewport: p.part('div', (div, count: number) =>
      div.onMount(watchSize({ count })).on('scroll', ({ top }) =>
        ScrollFadeListState.scrollFadeListMessage.Scrolled({
          top,
          content: model.content,
          view: model.view,
        }),
      ),
    ),
  }),
});

export function scrollFadeList<M>(h: Html.H<M>, options: ScrollFadeListOptions) {
  return ScrollFadeListControl(h, {
    key: options.key,
    props: { fadeHeight: options.fadeHeight ?? ScrollFadeListState.SCROLL_FADE_HEIGHT },
    view: (parts) =>
      h.div
        .attr('data-slot', 'scroll-fade-list')
        .class(stylex.props(scrollFadeListStyles.card).className, options.className)
        .children(
          parts
            .viewport(h.div, options.items.length)
            .key('viewport')
            .attrs({
              role: 'region',
              tabindex: '0',
              'aria-label': options.label ?? 'List',
            })
            .class(
              stylex.props(scrollFadeListStyles.viewport, microCraftWeb.scrollViewport).className,
            )
            .style(options.height === undefined ? {} : { height: `${options.height}px` })
            .children(
              h.div
                .key('list')
                .attr('role', 'list')
                .children(
                  options.items.map((item) =>
                    h.div
                      .key(item.id)
                      .attr('role', 'listitem')
                      .class(stylex.props(scrollFadeListStyles.row).className)
                      .children(
                        item.badge !== undefined &&
                          h.span
                            .key('badge')
                            .attr('aria-hidden', 'true')
                            .class(stylex.props(scrollFadeListStyles.badge).className)
                            .children(item.badge),
                        h.span
                          .key('label')
                          .class(stylex.props(scrollFadeListStyles.label).className)
                          .children(item.label),
                      ),
                  ),
                ),
            ),
          h.div
            .key('fade-top')
            .attrs({
              'aria-hidden': 'true',
              'data-edge': 'top',
              'data-visible': String(!parts.atTop),
            })
            .class(stylex.props(scrollFadeListStyles.fade, microCraftWeb.fadeTop).className)
            .style({ height: `${parts.top}px` }),
          h.div
            .key('fade-bottom')
            .attrs({
              'aria-hidden': 'true',
              'data-edge': 'bottom',
              'data-visible': String(!parts.atEnd),
            })
            .class(stylex.props(scrollFadeListStyles.fade, microCraftWeb.fadeBottom).className)
            .style({ height: `${parts.bottom}px` }),
        ),
  });
}
