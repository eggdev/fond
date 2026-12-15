import * as BlockMetricExplorerData from '@repo/design-system/ui/block-metric-explorer-data';
import * as BlockMetricExplorerState from '@repo/design-system/ui/block-metric-explorer-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

/** Tracks pointer hover and clicks across the metric explorer chart plot area. */
export const metricExplorerTrack = Mount.makeStream(
  'BlockMetricExplorerTrack',
  { args: { count: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockMetricExplorerState.BlockMetricExplorerMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        let { count } = first;
        const abort = new AbortController();
        const listen = { signal: abort.signal };
        let last = -1;

        const indexFromEvent = (clientX: number) => {
          const box = node.getBoundingClientRect();
          if (box.width <= 0 || count <= 1) {
            return 0;
          }
          const x = BlockMetricExplorerData.clamp(clientX - box.left, 0, box.width);
          return BlockMetricExplorerData.clamp(
            Math.round((x / box.width) * (count - 1)),
            0,
            count - 1,
          );
        };

        const onMove = (event: PointerEvent) => {
          const index = indexFromEvent(event.clientX);
          if (index !== last) {
            last = index;
            Queue.offerUnsafe(
              queue,
              BlockMetricExplorerState.BlockMetricExplorerMessage.Hovered({ index }),
            );
          }
        };

        const onLeave = () => {
          if (last !== -1) {
            last = -1;
            Queue.offerUnsafe(
              queue,
              BlockMetricExplorerState.BlockMetricExplorerMessage.Hovered({ index: -1 }),
            );
          }
        };

        const onClick = (event: MouseEvent) => {
          const index = indexFromEvent(event.clientX);
          Queue.offerUnsafe(
            queue,
            BlockMetricExplorerState.BlockMetricExplorerMessage.Activated({ index }),
          );
        };

        node.addEventListener('pointermove', onMove, listen);
        node.addEventListener('pointerleave', onLeave, listen);
        node.addEventListener('click', onClick, listen);

        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runForEach(changes, ({ count: nextCount }) =>
          Effect.sync(() => {
            count = nextCount;
            last = -1;
          }),
        );
      }),
    ),
);
