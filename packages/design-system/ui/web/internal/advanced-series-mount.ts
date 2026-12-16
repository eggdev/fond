import * as AdvancedSeriesState from '@repo/design-system/ui/advanced-series-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

type Message = typeof AdvancedSeriesState.AdvancedSeriesMessage.Type;

/** A touch captures the pointer to the column it started on; releasing it lets each column it crosses hear `pointerenter`. */
function release(event: PointerEvent) {
  const { target } = event;
  if (
    event.pointerType === 'touch' &&
    target instanceof Element &&
    target.hasPointerCapture(event.pointerId)
  ) {
    target.releasePointerCapture(event.pointerId);
  }
}

/**
 * Reports the plot's size, which the scene scales to, and lets a finger slide
 * across the hit columns: a touch captures the pointer to the column it
 * started on, so releasing the capture lets each column it crosses hear
 * `pointerenter`, as a mouse does.
 */
export const trackSeriesPlot = Mount.makeStream(
  'DesignSystemAdvancedSeriesPlot',
  { args: { kind: Schema.String } },
  (node: unknown, _first, changes) =>
    Stream.callback<Message>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const report = () =>
          Queue.offerUnsafe(
            queue,
            AdvancedSeriesState.AdvancedSeriesMessage.Resized({
              width: node.clientWidth,
              height: node.clientHeight,
            }),
          );
        const observer = new ResizeObserver(report);
        observer.observe(node);
        node.addEventListener('pointerdown', release);
        report();
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            observer.disconnect();
            node.removeEventListener('pointerdown', release);
          }),
        );
        yield* Stream.runDrain(changes);
      }),
    ),
);

/** Reports the tooltip panel's width, which decides the side of the crosshair it opens on. */
export const measureSeriesBox = Mount.makeStream(
  'DesignSystemAdvancedSeriesBox',
  { args: { flipped: Schema.Boolean } },
  (node: unknown, _first, changes) =>
    Stream.callback<Message>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const report = () =>
          Queue.offerUnsafe(
            queue,
            AdvancedSeriesState.AdvancedSeriesMessage.BoxSized({ width: node.offsetWidth }),
          );
        const observer = new ResizeObserver(report);
        observer.observe(node);
        report();
        yield* Effect.addFinalizer(() => Effect.sync(() => observer.disconnect()));
        yield* Stream.runDrain(changes);
      }),
    ),
);
