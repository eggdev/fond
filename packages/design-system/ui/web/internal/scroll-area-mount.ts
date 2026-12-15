import * as ScrollAreaGeometry from '@repo/design-system/ui/scroll-area-geometry';
import type { ScrollSignal, ScrollVisibility } from '@repo/design-system/ui/scroll-area-geometry';
import { makeBar } from '@repo/design-system/ui/web/internal/scroll-area-bar';
import type { Bar } from '@repo/design-system/ui/web/internal/scroll-area-bar';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

const types = Schema.Literals(['hover', 'scroll', 'auto', 'always']);
/** Radix polls the viewport every frame until the scroll has been still this long, since momentum scrolling fires no event. */
const settleMs = 100;

/** A wait that a new one replaces, as `clearTimeout` and `setTimeout` pair up, run on the effect clock. */
function waiter(fork: (effect: Effect.Effect<void>, options: { signal: AbortSignal }) => unknown) {
  let pending: AbortController | undefined;
  const cancel = () => {
    pending?.abort();
    pending = undefined;
  };
  return {
    start: (ms: number, action: () => void) => {
      cancel();
      pending = new AbortController();
      fork(Effect.sleep(ms).pipe(Effect.andThen(Effect.sync(action))), { signal: pending.signal });
    },
    cancel,
  };
}

/** Runs `measure` after the next frame of a resize of the element. */
function observer(signal: AbortSignal) {
  return (element: Element, measure: () => void) => {
    let frame = 0;
    const resize = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    resize.observe(element);
    signal.addEventListener('abort', () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    });
  };
}

/**
 * Radix's `ScrollArea` for the root of the scroll area: one mount does what
 * Radix's context and effects do. It writes the values that change with
 * scrolling (the thumb's place and size, each bar's `data-state` and
 * display) straight to the elements, and times the hide of the bars on the
 * effect clock.
 */
export const scrollAreaMount = Mount.make(
  'DesignSystemScrollArea',
  {
    args: { type: types, hideDelay: Schema.Number, dir: Schema.String, forceMount: Schema.Boolean },
  },
  (node: unknown, first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      const root = node;
      const viewport = root.querySelector<HTMLElement>(
        ':scope > [data-radix-scroll-area-viewport]',
      );
      if (viewport === null) {
        return Component.noop;
      }
      const fork = Effect.runForkWith(yield* Effect.context<never>());
      const abort = new AbortController();
      const { signal } = abort;
      const listen = { signal };
      const hover = waiter(fork);
      const idle = waiter(fork);
      const ended = waiter(fork);
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          abort.abort();
          hover.cancel();
          idle.cancel();
          ended.cancel();
        }),
      );
      let current = first;
      let hovering = false;
      let scrolling: ScrollVisibility = 'hidden';
      const bars: Bar[] = [];

      const apply = (bar: Bar) => {
        const { present, state } = ScrollAreaGeometry.barPresence({
          type: current.type,
          forceMount: current.forceMount,
          hover: hovering,
          scroll: scrolling,
          overflow: bar.overflow(),
        });
        bar.element.style.display = present ? '' : 'none';
        if (state === undefined) {
          delete bar.element.dataset['state'];
        } else {
          bar.element.dataset['state'] = state;
        }
      };
      const applyAll = () => {
        for (const bar of bars) {
          apply(bar);
        }
        // A viewport that scrolls takes the keyboard, so its keys reach it (WCAG 2.1.1).
        if (bars.some((bar) => bar.overflow())) {
          viewport.setAttribute('tabindex', '0');
        } else {
          viewport.removeAttribute('tabindex');
        }
      };

      const content =
        viewport.firstElementChild instanceof HTMLElement ? viewport.firstElementChild : null;
      const context = {
        root,
        viewport,
        content,
        signal,
        reversed: () => current.dir === 'rtl',
        observe: observer(signal),
        changed: applyAll,
      };
      for (const axis of ['y', 'x'] as const) {
        const bar = makeBar(context, axis);
        if (bar !== null) {
          bars.push(bar);
        }
      }

      // The thumb follows the viewport's scroll, momentum included.
      let frame = 0;
      let previous = { left: viewport.scrollLeft, top: viewport.scrollTop };
      let lastScroll = 0;
      const placeAll = () => {
        for (const bar of bars) {
          bar.place();
        }
      };
      const poll = (time: number) => {
        const next = { left: viewport.scrollLeft, top: viewport.scrollTop };
        if (next.left !== previous.left || next.top !== previous.top) {
          placeAll();
        }
        previous = next;
        frame = time - lastScroll > settleMs ? 0 : requestAnimationFrame(poll);
      };
      signal.addEventListener('abort', () => cancelAnimationFrame(frame));
      const send = (event: ScrollSignal) => {
        const next = ScrollAreaGeometry.nextScrollVisibility(scrolling, event);
        if (next === undefined) {
          return;
        }
        scrolling = next;
        idle.cancel();
        if (next === 'idle') {
          idle.start(current.hideDelay, () => send('HIDE'));
        }
        applyAll();
      };
      viewport.addEventListener(
        'scroll',
        (event) => {
          lastScroll = event.timeStamp;
          placeAll();
          if (frame === 0) {
            previous = { left: viewport.scrollLeft, top: viewport.scrollTop };
            frame = requestAnimationFrame(poll);
          }
          send('SCROLL');
          ended.start(settleMs, () => send('SCROLL_END'));
        },
        listen,
      );
      for (const bar of bars) {
        bar.element.addEventListener('pointerenter', () => send('POINTER_ENTER'), listen);
        bar.element.addEventListener('pointerleave', () => send('POINTER_LEAVE'), listen);
      }

      // type="hover": the bars show while the pointer is in the root, and hide `hideDelay` after it leaves.
      root.addEventListener(
        'pointerenter',
        () => {
          hover.cancel();
          hovering = true;
          applyAll();
        },
        listen,
      );
      root.addEventListener(
        'pointerleave',
        () =>
          hover.start(current.hideDelay, () => {
            hovering = false;
            applyAll();
          }),
        listen,
      );

      // The corner: where both bars meet, unless the type is "scroll".
      const [vertical, across] = [
        bars.find((bar) => bar.axis === 'y'),
        bars.find((bar) => bar.axis === 'x'),
      ];
      const corner = root.querySelector<HTMLElement>(':scope > [data-scroll-area-corner]');
      const measureCorner = () => {
        const both = vertical !== undefined && across !== undefined && current.type !== 'scroll';
        const width = both ? vertical.element.offsetWidth : 0;
        const height = both ? across.element.offsetHeight : 0;
        if (across !== undefined) {
          across.element.style.right = `${width}px`;
        }
        if (corner !== null) {
          corner.style.display = width && height ? 'block' : 'none';
          corner.style.width = `${width}px`;
          corner.style.height = `${height}px`;
        }
      };
      if (vertical !== undefined && across !== undefined) {
        context.observe(vertical.element, measureCorner);
        context.observe(across.element, measureCorner);
      }
      measureCorner();
      applyAll();

      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          current = next;
          measureCorner();
          applyAll();
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);
