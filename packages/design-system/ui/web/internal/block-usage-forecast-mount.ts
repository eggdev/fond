import * as BlockUsageForecastData from '@repo/design-system/ui/block-usage-forecast-data';
import * as BlockUsageForecastState from '@repo/design-system/ui/block-usage-forecast-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

/** Pointer dragging for the budget handle slider overlaid on the plot. */
export const budgetHandleDrag = Mount.makeStream(
  'BlockUsageForecastBudgetDrag',
  {
    args: {
      budget: Schema.Number,
      top: Schema.Number,
      step: Schema.Number,
    },
  },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockUsageForecastState.BlockUsageForecastMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        let cur = first;
        let dragging = false;
        let grab = 0;
        const abort = new AbortController();
        const listen = { signal: abort.signal };

        const emit = (value: number) => {
          const snapped = BlockUsageForecastData.clamp(
            Math.round(value / cur.step) * cur.step,
            cur.step,
            cur.top,
          );
          Queue.offerUnsafe(
            queue,
            BlockUsageForecastState.BlockUsageForecastMessage.SetBudget({ value: snapped }),
          );
        };
        const valueAt = (clientY: number) => {
          const box = node.parentElement?.getBoundingClientRect();
          if (box === undefined || box.height <= 0) {
            return cur.budget;
          }
          const y = clientY + grab - box.top;
          return (1 - y / box.height) * cur.top;
        };

        node.addEventListener(
          'pointerdown',
          (event: PointerEvent) => {
            if (event.button !== 0) {
              return;
            }
            const box = node.getBoundingClientRect();
            grab = box.top + box.height / 2 - event.clientY;
            dragging = true;
            node.setPointerCapture(event.pointerId);
            node.focus({ preventScroll: true });
            event.preventDefault();
            event.stopPropagation();
          },
          listen,
        );
        node.addEventListener(
          'pointermove',
          (event: PointerEvent) => {
            if (dragging) {
              event.stopPropagation();
              emit(valueAt(event.clientY));
            }
          },
          listen,
        );
        const endDrag = (event: PointerEvent) => {
          dragging = false;
          if (node.hasPointerCapture(event.pointerId)) {
            node.releasePointerCapture(event.pointerId);
          }
        };
        node.addEventListener('pointerup', endDrag, listen);
        node.addEventListener('pointercancel', endDrag, listen);

        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            cur = next;
          }),
        );
      }),
    ),
);

/** Pointer tracking over the forecast plot surface to inspect any day. */
export const forecastPlotTrack = Mount.makeStream(
  'BlockUsageForecastPlotTrack',
  { args: { days: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockUsageForecastState.BlockUsageForecastMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const abort = new AbortController();
        const listen = { signal: abort.signal };
        let last = -1;
        let { days } = first;

        const onMove = (event: PointerEvent) => {
          const target =
            event.target instanceof Element ? event.target.closest('[role="slider"]') : null;
          if (target !== null) {
            return;
          }
          const box = node.getBoundingClientRect();
          if (box.width <= 0) {
            return;
          }
          const x = BlockUsageForecastData.clamp(event.clientX - box.left, 0, box.width);
          const index = BlockUsageForecastData.clamp(
            Math.round((x / box.width) * (days - 1)),
            0,
            days - 1,
          );
          if (index !== last) {
            last = index;
            Queue.offerUnsafe(
              queue,
              BlockUsageForecastState.BlockUsageForecastMessage.HoveredDay({ index }),
            );
          }
        };
        const onLeave = () => {
          if (last !== -1) {
            last = -1;
            Queue.offerUnsafe(
              queue,
              BlockUsageForecastState.BlockUsageForecastMessage.HoveredDay({ index: -1 }),
            );
          }
        };

        node.addEventListener('pointermove', onMove, listen);
        node.addEventListener('pointerdown', onMove, listen);
        node.addEventListener('pointerleave', onLeave, listen);

        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            ({ days } = next);
          }),
        );
      }),
    ),
);
