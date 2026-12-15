import * as BlockAiInsightCardData from '@repo/design-system/ui/block-ai-insight-card-data';
import * as BlockAiInsightCardState from '@repo/design-system/ui/block-ai-insight-card-state';
import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'effect/ui';

/** Reports the day under the pointer as it moves across the plot, and none as the mouse leaves it. A touch that lifts leaves the day shown, as the source's chart does. */
export const insightPlotTrack = Mount.makeStream(
  'BlockAiInsightCardPlotTrack',
  { args: {} },
  (node: unknown, _first, changes) =>
    Stream.callback<typeof BlockAiInsightCardState.InsightMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const abort = new AbortController();
        const listen = { signal: abort.signal };
        let last = -1;
        const report = (index: number) => {
          if (index !== last) {
            last = index;
            Queue.offerUnsafe(queue, BlockAiInsightCardState.InsightMessage.Hovered({ index }));
          }
        };
        const onMove = (event: PointerEvent) => {
          const box = node.getBoundingClientRect();
          if (box.width <= 0) {
            return;
          }
          const share = (event.clientX - box.left) / box.width;
          report(
            Math.min(
              BlockAiInsightCardData.DAYS.length - 1,
              Math.max(0, Math.round(share * (BlockAiInsightCardData.DAYS.length - 1))),
            ),
          );
        };
        node.addEventListener('pointermove', onMove, listen);
        node.addEventListener('pointerdown', onMove, listen);
        node.addEventListener('mouseleave', () => report(-1), listen);

        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runDrain(changes);
      }),
    ),
);
