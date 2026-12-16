import * as BlockHorizonChartData from '@repo/design-system/ui/block-horizon-chart-data';
import * as BlockHorizonChartState from '@repo/design-system/ui/block-horizon-chart-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import type { Cause } from 'effect';
import { Mount } from 'effect/ui';

const onLeave =
  (queue: Queue.Queue<typeof BlockHorizonChartState.BlockHorizonChartMessage.Type, Cause.Done>) =>
  () => {
    Queue.offerUnsafe(queue, BlockHorizonChartState.BlockHorizonChartMessage.Left());
  };

/** Tracks pointer movement across the horizon chart strips. */
export const horizonPlotTrack = Mount.makeStream(
  'BlockHorizonTrack',
  { args: { days: Schema.Number, rows: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockHorizonChartState.BlockHorizonChartMessage.Type>((queue) =>
      Effect.gen(function* () {
        let size = first;
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const abort = new AbortController();
        const listen = { signal: abort.signal };

        const onMove = (event: PointerEvent) => {
          const box = node.getBoundingClientRect();
          if (box.width <= 0) {
            return;
          }
          const x = BlockHorizonChartData.clamp(event.clientX - box.left, 0, box.width);
          const y = BlockHorizonChartData.clamp(event.clientY - box.top, 0, box.height);
          Queue.offerUnsafe(
            queue,
            BlockHorizonChartState.BlockHorizonChartMessage.Hovered({
              day: BlockHorizonChartData.clamp(
                Math.round((x / box.width) * (size.days - 1)),
                0,
                size.days - 1,
              ),
              row: BlockHorizonChartData.clamp(
                Math.floor(y / BlockHorizonChartData.ROW_PITCH),
                0,
                size.rows - 1,
              ),
            }),
          );
        };
        node.addEventListener('pointermove', onMove, listen);
        node.addEventListener('pointerleave', onLeave(queue), listen);
        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            size = next;
          }),
        );
      }),
    ),
);
