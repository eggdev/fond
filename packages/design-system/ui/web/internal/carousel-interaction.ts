import * as CarouselState from '@repo/design-system/ui/carousel-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

const carouselRoot = "[aria-roledescription='carousel']";

/**
 * Runs on the viewport: it reports the sizes of the content and of a slide, takes the arrow
 * keys of the whole carousel, and turns a pointer drag along the axis into drag messages.
 */
export const carouselInteraction = Mount.makeStream(
  'DesignSystemCarouselInteraction',
  { args: { vertical: Schema.Boolean, draggable: Schema.Boolean } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof CarouselState.carouselMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const doc = node.ownerDocument;
        let args = first;
        const abort = new AbortController();
        const opts = { signal: abort.signal };

        const size = (el: Element) => {
          const box = el.getBoundingClientRect();
          return args.vertical ? box.height : box.width;
        };
        const measure = () => {
          const content = node.firstElementChild;
          if (content === null) {
            return;
          }
          Queue.offerUnsafe(queue, CarouselState.carouselMessage.View({ size: size(content) }));
          if (content.firstElementChild !== null) {
            Queue.offerUnsafe(
              queue,
              CarouselState.carouselMessage.Slide({ size: size(content.firstElementChild) }),
            );
          }
        };
        const observer = new ResizeObserver(measure);
        observer.observe(node);
        if (node.firstElementChild !== null) {
          observer.observe(node.firstElementChild);
          if (node.firstElementChild.firstElementChild !== null) {
            observer.observe(node.firstElementChild.firstElementChild);
          }
        }
        measure();

        // The arrow keys of every key pressed inside the carousel, in the capture phase.
        doc.addEventListener(
          'keydown',
          (event) => {
            const root = node.closest(carouselRoot);
            if (root === null || !(event.target instanceof Node) || !root.contains(event.target)) {
              return;
            }
            const previous = args.vertical ? 'ArrowUp' : 'ArrowLeft';
            const next = args.vertical ? 'ArrowDown' : 'ArrowRight';
            if (event.key === previous || event.key === next) {
              event.preventDefault();
              Queue.offerUnsafe(
                queue,
                event.key === previous
                  ? CarouselState.carouselMessage.Previous()
                  : CarouselState.carouselMessage.Next(),
              );
            }
          },
          { ...opts, capture: true },
        );

        let press: { id: number; at: number; x: number; y: number; dragging: boolean } | undefined;
        let ignoreClick = false;
        const delta = (e: PointerEvent, start: { x: number; y: number }) =>
          args.vertical ? e.clientY - start.y : e.clientX - start.x;
        node.addEventListener(
          'pointerdown',
          (e) => {
            if (!args.draggable || !e.isPrimary || e.button !== 0 || press !== undefined) {
              return;
            }
            press = {
              id: e.pointerId,
              at: e.timeStamp,
              x: e.clientX,
              y: e.clientY,
              dragging: false,
            };
            ignoreClick = false;
          },
          opts,
        );
        doc.addEventListener(
          'pointermove',
          (e) => {
            if (press === undefined || press.id !== e.pointerId) {
              return;
            }
            const along = delta(e, press);
            if (!press.dragging) {
              const across = args.vertical ? e.clientX - press.x : e.clientY - press.y;
              const threshold = e.pointerType === 'touch' ? 10 : 3;
              if (Math.abs(across) > Math.max(threshold, Math.abs(along))) {
                press = undefined;
                return;
              }
              if (Math.abs(along) < threshold) {
                return;
              }
              press.dragging = true;
              node.setPointerCapture(e.pointerId);
            }
            if (e.cancelable) {
              e.preventDefault();
            }
            Queue.offerUnsafe(queue, CarouselState.carouselMessage.Drag({ delta: along }));
          },
          { ...opts, passive: false },
        );
        doc.addEventListener(
          'pointerup',
          (e) => {
            if (press === undefined || press.id !== e.pointerId) {
              return;
            }
            if (press.dragging) {
              const along = delta(e, press);
              Queue.offerUnsafe(
                queue,
                CarouselState.carouselMessage.Release({
                  delta: along,
                  velocity: Math.abs(along) / Math.max(1, e.timeStamp - press.at),
                }),
              );
              ignoreClick = true;
            }
            press = undefined;
          },
          opts,
        );
        doc.addEventListener(
          'pointercancel',
          (e) => {
            if (e.pointerId === press?.id) {
              press = undefined;
              Queue.offerUnsafe(queue, CarouselState.carouselMessage.Cancel());
            }
          },
          opts,
        );
        // A drag that ends on a slide's own control must not press it.
        node.addEventListener(
          'click',
          (e) => {
            if (ignoreClick) {
              ignoreClick = false;
              e.preventDefault();
              e.stopImmediatePropagation();
            }
          },
          { ...opts, capture: true },
        );

        yield* Effect.forkScoped(
          Stream.runForEach(changes, (now) =>
            Effect.sync(() => {
              const turned = now.vertical !== args.vertical;
              args = now;
              if (turned) {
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
