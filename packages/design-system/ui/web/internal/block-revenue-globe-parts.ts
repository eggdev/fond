import * as BlockRevenueGlobeState from '@repo/design-system/ui/block-revenue-globe-state';
import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'effect/ui';

export const GlobeDrag = Mount.makeStream('RevenueGlobeDrag', { args: {} }, (node: unknown) =>
  Stream.callback<typeof BlockRevenueGlobeState.BlockRevenueGlobeMessage.Type>((queue) =>
    Effect.gen(function* () {
      if (!(node instanceof SVGElement)) {
        return;
      }
      let dragging = false;
      let lastX = 0;
      let lastY = 0;
      const down = (e: PointerEvent) => {
        if (e.button !== 0) {
          return;
        }
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
      };
      const move = (e: PointerEvent) => {
        if (!dragging) {
          return;
        }
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        Queue.offerUnsafe(
          queue,
          BlockRevenueGlobeState.BlockRevenueGlobeMessage.Turned({
            dyaw: dx * 0.008,
            dpitch: -dy * 0.008,
          }),
        );
      };
      const up = () => {
        dragging = false;
      };
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          node.addEventListener('pointerdown', down);
          window.addEventListener('pointermove', move);
          window.addEventListener('pointerup', up);
          window.addEventListener('pointercancel', up);
        }),
        () =>
          Effect.sync(() => {
            node.removeEventListener('pointerdown', down);
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
          }),
      );
      yield* Effect.never;
    }),
  ),
);
