import type { IxSnapCarouselOptions } from '@repo/design-system/ui/ix-snap-carousel-options';
import * as IxSnapCarouselState from '@repo/design-system/ui/ix-snap-carousel-state';
import { ixSnapCarousel as ixSnapCarouselStyles } from '@repo/design-system/ui/styles/ix-snap-carousel';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixCardsWeb } from '@repo/design-system/ui/web/internal/ix-cards.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ChevronLeft, ChevronRight } from 'lucide';

const snapCarouselInteraction = Mount.makeStream(
  'IxSnapCarouselInteraction',
  { args: { total: Schema.Number, peek: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof IxSnapCarouselState.ixSnapCarouselMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const doc = node.ownerDocument;
        let args = first;
        const abort = new AbortController();
        const opts = { signal: abort.signal };

        const measure = () => {
          const width = Math.max(0, node.getBoundingClientRect().width - args.peek * 2);
          Queue.offerUnsafe(queue, IxSnapCarouselState.ixSnapCarouselMessage.Resized({ width }));
        };
        const observer = new ResizeObserver(measure);
        observer.observe(node);
        measure();

        node.addEventListener(
          'keydown',
          (event) => {
            if (event.key === 'ArrowRight') {
              event.preventDefault();
              Queue.offerUnsafe(queue, IxSnapCarouselState.ixSnapCarouselMessage.Move({ dir: 1 }));
            } else if (event.key === 'ArrowLeft') {
              event.preventDefault();
              Queue.offerUnsafe(queue, IxSnapCarouselState.ixSnapCarouselMessage.Move({ dir: -1 }));
            } else if (event.key === 'Home') {
              event.preventDefault();
              Queue.offerUnsafe(queue, IxSnapCarouselState.ixSnapCarouselMessage.GoTo({ to: 0 }));
            } else if (event.key === 'End') {
              event.preventDefault();
              Queue.offerUnsafe(
                queue,
                IxSnapCarouselState.ixSnapCarouselMessage.GoTo({ to: args.total - 1 }),
              );
            }
          },
          opts,
        );

        let press: { id: number; x: number; y: number; at: number; dragging: boolean } | undefined;
        node.addEventListener(
          'pointerdown',
          (event) => {
            if (args.total < 2 || !event.isPrimary || event.button !== 0 || press !== undefined) {
              return;
            }
            press = {
              id: event.pointerId,
              x: event.clientX,
              y: event.clientY,
              at: event.timeStamp,
              dragging: false,
            };
          },
          opts,
        );
        doc.addEventListener(
          'pointermove',
          (event) => {
            if (press === undefined || press.id !== event.pointerId) {
              return;
            }
            const dx = event.clientX - press.x;
            const dy = event.clientY - press.y;
            if (!press.dragging) {
              const threshold = event.pointerType === 'touch' ? 10 : 4;
              if (Math.abs(dy) > Math.max(threshold, Math.abs(dx))) {
                press = undefined;
                return;
              }
              if (Math.abs(dx) < threshold) {
                return;
              }
              press.dragging = true;
              node.setPointerCapture(event.pointerId);
            }
            if (event.cancelable) {
              event.preventDefault();
            }
            Queue.offerUnsafe(
              queue,
              IxSnapCarouselState.ixSnapCarouselMessage.DragMoved({ delta: dx }),
            );
          },
          { ...opts, passive: false },
        );
        doc.addEventListener(
          'pointerup',
          (event) => {
            if (press === undefined || press.id !== event.pointerId) {
              return;
            }
            if (press.dragging) {
              const dx = event.clientX - press.x;
              const dt = Math.max(1, event.timeStamp - press.at);
              Queue.offerUnsafe(
                queue,
                IxSnapCarouselState.ixSnapCarouselMessage.DragEnded({
                  delta: dx,
                  velocity: dx / dt,
                }),
              );
            }
            press = undefined;
          },
          opts,
        );
        doc.addEventListener(
          'pointercancel',
          (event) => {
            if (press !== undefined && press.id === event.pointerId) {
              press = undefined;
              Queue.offerUnsafe(queue, IxSnapCarouselState.ixSnapCarouselMessage.DragCanceled());
            }
          },
          opts,
        );

        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              const peekChanged = next.peek !== args.peek;
              args = next;
              if (peekChanged) {
                measure();
              }
            }),
          ),
        );
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            abort.abort();
            observer.disconnect();
          }),
        );
      }),
    ),
);

const IxSnapCarouselControl = Html.component(IxSnapCarouselState.ixSnapCarouselSpec).make({
  init: ($) => IxSnapCarouselState.initialIxSnapCarouselModel($.props),
  update: {
    Resized: ($, { width }) =>
      Math.abs($.model.slideWidth - width) < 0.5 ? $.model : $.evolve({ slideWidth: width }),
    DragMoved: ($, { delta }) => $.evolve({ dragDelta: delta }),
    DragCanceled: ($) => ($.model.dragDelta === null ? $.model : $.evolve({ dragDelta: null })),
    DragEnded: ($, { delta, velocity }) => {
      const target = IxSnapCarouselState.resolveIxSnapRelease($.props, $.model, delta, velocity);
      const current = IxSnapCarouselState.ixSnapCarouselScene($.props, $.model).index;
      if (target === current) {
        return $.evolve({ dragDelta: null });
      }
      const next = $.evolve({
        dragDelta: null,
        index: $.props.index === undefined ? target : $.model.index,
      });
      return next.emit(IxSnapCarouselState.ixSnapCarouselEvents.IndexChanged({ index: target }));
    },
    GoTo: ($, { to }) => {
      const target = IxSnapCarouselState.clampIxSnapIndex(to, $.props.count);
      const current = IxSnapCarouselState.ixSnapCarouselScene($.props, $.model).index;
      if (target === current) {
        return $.evolve({ dragDelta: null });
      }
      const next = $.evolve({
        dragDelta: null,
        index: $.props.index === undefined ? target : $.model.index,
      });
      return next.emit(IxSnapCarouselState.ixSnapCarouselEvents.IndexChanged({ index: target }));
    },
    Move: ($, { dir }) => {
      const scene = IxSnapCarouselState.ixSnapCarouselScene($.props, $.model);
      const target = IxSnapCarouselState.clampIxSnapIndex(scene.index + dir, scene.total);
      if (target === scene.index) {
        return $.model;
      }
      const next = $.evolve({
        dragDelta: null,
        index: $.props.index === undefined ? target : $.model.index,
      });
      return next.emit(IxSnapCarouselState.ixSnapCarouselEvents.IndexChanged({ index: target }));
    },
  },
  parts: (p, model) => {
    const scene = IxSnapCarouselState.ixSnapCarouselScene(p.props, model);
    return {
      scene,
      hintId: p.id('hint'),
      viewport: p.part('div', (element) =>
        element.onMount(snapCarouselInteraction({ total: scene.total, peek: p.props.peek })),
      ),
      dot: p.part('button', (button, index: number) =>
        button.on('click', IxSnapCarouselState.ixSnapCarouselMessage.GoTo({ to: index })),
      ),
      prev: p.part('button', (button) =>
        button.on('click', IxSnapCarouselState.ixSnapCarouselMessage.Move({ dir: -1 })),
      ),
      next: p.part('button', (button) =>
        button.on('click', IxSnapCarouselState.ixSnapCarouselMessage.Move({ dir: 1 })),
      ),
    };
  },
});

/** `<IxSnapCarousel>`: a snap-aligned slide track with prev/next buttons, indicator dots, drag and keyboard navigation. */
export function ixSnapCarousel<M, R = never>(
  h: Html.H<M>,
  options: IxSnapCarouselOptions<M, View.Content<M, R>>,
) {
  const gap = options.gap ?? 12;
  const peek = options.peek ?? 0;
  const prevLabel = options.prevLabel ?? 'Previous slide';
  const nextLabel = options.nextLabel ?? 'Next slide';
  const { slides } = options;

  return IxSnapCarouselControl(h, {
    key: options.key,
    props: {
      count: slides.length,
      ...(options.index === undefined ? {} : { index: options.index }),
      defaultIndex: options.defaultIndex ?? 0,
      gap,
      peek,
    },
    onEmit: {
      IndexChanged: ({ index }) => options.onIndexChange?.(index),
    },
    view: ({ scene, hintId, viewport, dot, prev, next }) =>
      h.div.class(stylex.props(ixSnapCarouselStyles.root).className, options.className).children(
        viewport(
          h.div
            .attrs({
              role: 'group',
              'aria-roledescription': 'carousel',
              'aria-label': options.label,
              'aria-describedby': hintId,
              tabindex: '0',
            })
            .class(
              stylex.props(
                ixSnapCarouselStyles.viewport,
                ixCardsWeb.carouselViewport,
                ixCardsWeb.focusRing,
              ).className,
            )
            .style({ paddingLeft: `${peek}px`, paddingRight: `${peek}px` }),
        ).children(
          h.div
            .attr('draggable', 'false')
            .class(
              stylex.props(
                ixSnapCarouselStyles.track,
                ixCardsWeb.carouselTrack,
                scene.dragging && ixCardsWeb.carouselTrackDragging,
              ).className,
            )
            .style({
              gap: `${gap}px`,
              transform: `translate3d(${scene.offset}px, 0px, 0px)`,
            })
            .children(
              slides.map((slide, index) =>
                h.div
                  .key(`slide-${index}`)
                  .attrs({
                    role: 'group',
                    'aria-roledescription': 'slide',
                    'aria-label': `${index + 1} of ${scene.total}`,
                    inert: index === scene.index ? undefined : '',
                  })
                  .class(
                    stylex.props(
                      ixSnapCarouselStyles.slide,
                      ixCardsWeb.carouselSlide,
                      index !== scene.shown && ixCardsWeb.carouselSlideInactive,
                    ).className,
                  )
                  .children(slide),
              ),
            ),
        ),
        h.div.class(stylex.props(ixSnapCarouselStyles.footer).className).children(
          h.span.class(stylex.props(ixSnapCarouselStyles.dots).className).children(
            slides.map((_, index) =>
              dot(
                h.button
                  .key(`dot-${index}`)
                  .attrs({
                    type: 'button',
                    'aria-label': `Go to slide ${index + 1}`,
                    'aria-current': index === scene.index ? 'true' : undefined,
                  })
                  .class(
                    stylex.props(
                      ixSnapCarouselStyles.dotButton,
                      ixCardsWeb.carouselDotButton,
                      ixCardsWeb.focusRing,
                    ).className,
                  ),
                index,
              ).children(
                h.span.class(
                  stylex.props(
                    ixSnapCarouselStyles.dotBar,
                    ixCardsWeb.carouselDotBar,
                    index === scene.shown && ixSnapCarouselStyles.dotBarActive,
                    index === scene.shown && ixCardsWeb.carouselDotBarActive,
                  ).className,
                ),
              ),
            ),
          ),
          h.span.class(stylex.props(ixSnapCarouselStyles.controls).className).children(
            prev(
              h.button
                .key('prev')
                .attrs({
                  type: 'button',
                  'aria-label': prevLabel,
                  disabled: scene.canPrev ? undefined : '',
                })
                .class(
                  stylex.props(
                    ixSnapCarouselStyles.navButton,
                    ixCardsWeb.surfaceButton,
                    !scene.canPrev && ixSnapCarouselStyles.navButtonDisabled,
                    !scene.canPrev && ixCardsWeb.surfaceButtonDisabled,
                  ).className,
                ),
            ).children(icon(h, { icon: ChevronLeft, size: 14 })),
            next(
              h.button
                .key('next')
                .attrs({
                  type: 'button',
                  'aria-label': nextLabel,
                  disabled: scene.canNext ? undefined : '',
                })
                .class(
                  stylex.props(
                    ixSnapCarouselStyles.navButton,
                    ixCardsWeb.surfaceButton,
                    !scene.canNext && ixSnapCarouselStyles.navButtonDisabled,
                    !scene.canNext && ixCardsWeb.surfaceButtonDisabled,
                  ).className,
                ),
            ).children(icon(h, { icon: ChevronRight, size: 14 })),
          ),
        ),
        h.span
          .id(hintId)
          .class(stylex.props(ixCardsWeb.srOnly).className)
          .children(`Left and right arrow keys move between ${scene.total} slides.`),
        h.span
          .attrs({ 'aria-live': 'polite', 'aria-atomic': 'true' })
          .class(stylex.props(ixCardsWeb.srOnly).className)
          .children(`Slide ${scene.index + 1} of ${scene.total}`),
      ),
  });
}
