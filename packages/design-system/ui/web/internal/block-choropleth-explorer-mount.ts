import * as BlockChoroplethExplorerState from '@repo/design-system/ui/block-choropleth-explorer-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

function hitOf(target: EventTarget | null, root: HTMLElement): number {
  const el = target instanceof Element ? target.closest('[data-hit]') : null;
  const hit =
    (el instanceof HTMLElement || el instanceof SVGElement) && root.contains(el)
      ? el.dataset['hit']
      : undefined;
  if (hit === undefined || !hit.startsWith('r:')) {
    return -1;
  }
  return Number(hit.slice(2));
}

export const regionMapTrack = Mount.makeStream(
  'BlockChoroplethMapTrack',
  { args: { on: Schema.String } },
  (node: unknown, _first, changes) =>
    Stream.callback<typeof BlockChoroplethExplorerState.BlockChoroplethExplorerMessage.Type>(
      (queue) =>
        Effect.gen(function* () {
          if (!(node instanceof HTMLElement)) {
            return;
          }
          const abort = new AbortController();
          const listen = { signal: abort.signal };
          let last = -1;

          const onMove = (event: PointerEvent) => {
            if (event.pointerType === 'touch') {
              return;
            }
            const index = hitOf(event.target, node);
            if (index !== last) {
              last = index;
              Queue.offerUnsafe(
                queue,
                BlockChoroplethExplorerState.BlockChoroplethExplorerMessage.Hovered({ index }),
              );
            }
          };
          const onLeave = () => {
            if (last !== -1) {
              last = -1;
              Queue.offerUnsafe(
                queue,
                BlockChoroplethExplorerState.BlockChoroplethExplorerMessage.Hovered({ index: -1 }),
              );
            }
          };
          const onClick = (event: MouseEvent) => {
            const index = hitOf(event.target, node);
            if (index >= 0) {
              Queue.offerUnsafe(
                queue,
                BlockChoroplethExplorerState.BlockChoroplethExplorerMessage.Opened({ index }),
              );
            }
          };

          node.addEventListener('pointermove', onMove, listen);
          node.addEventListener('pointerleave', onLeave, listen);
          node.addEventListener('click', onClick, listen);

          yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
          yield* Stream.runDrain(changes);
        }),
    ),
);

export const regionListTrack = Mount.makeStream(
  'BlockChoroplethListTrack',
  { args: { on: Schema.String } },
  (node: unknown, _first, changes) =>
    Stream.callback<typeof BlockChoroplethExplorerState.BlockChoroplethExplorerMessage.Type>(
      (queue) =>
        Effect.gen(function* () {
          if (!(node instanceof HTMLElement)) {
            return;
          }
          const abort = new AbortController();
          const listen = { signal: abort.signal };
          let last = -1;

          const onMove = (event: PointerEvent) => {
            if (event.pointerType === 'touch') {
              return;
            }
            const index = hitOf(event.target, node);
            if (index !== last) {
              last = index;
              Queue.offerUnsafe(
                queue,
                BlockChoroplethExplorerState.BlockChoroplethExplorerMessage.Hovered({ index }),
              );
            }
          };
          const onLeave = () => {
            if (last !== -1) {
              last = -1;
              Queue.offerUnsafe(
                queue,
                BlockChoroplethExplorerState.BlockChoroplethExplorerMessage.Hovered({ index: -1 }),
              );
            }
          };

          node.addEventListener('pointermove', onMove, listen);
          node.addEventListener('pointerleave', onLeave, listen);

          yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
          yield* Stream.runDrain(changes);
        }),
    ),
);

export const focusOn = Mount.make(
  'BlockChoroplethFocusOn',
  { args: { seq: Schema.Number } },
  (node: unknown, first) =>
    Effect.sync(() => {
      if (first.seq > 0 && node instanceof HTMLElement) {
        node.focus();
      }
    }).pipe(Effect.as(Component.noop)),
);
