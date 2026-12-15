import * as BlockMarketTerminalFormat from '@repo/design-system/ui/block-market-terminal-format';
import * as BlockMarketTerminalState from '@repo/design-system/ui/block-market-terminal-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

/** Tracks pointer hover, drag-to-zoom, wheel zoom/pan, and keyboard navigation on the candlestick chart. */
export const marketChartInteract = Mount.makeStream(
  'BlockMarketChartInteract',
  { args: { shown: Schema.Number, start: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockMarketTerminalState.BlockMarketTerminalMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        let state = first;
        const abort = new AbortController();
        const listen = { signal: abort.signal };
        let startX = 0;
        let dragging = false;
        let moved = false;
        let lastHover = -1;

        const indexAt = (clientX: number) => {
          const box = node.getBoundingClientRect();
          const plotW = Math.max(1, box.width - 56);
          return BlockMarketTerminalFormat.clamp(
            Math.floor(((clientX - box.left) / plotW) * state.shown),
            0,
            Math.max(0, state.shown - 1),
          );
        };

        const onDown = (e: PointerEvent) => {
          if (e.button !== 0) {
            return;
          }
          dragging = true;
          moved = false;
          startX = e.clientX;
        };

        const onMove = (e: PointerEvent) => {
          if (dragging && Math.abs(e.clientX - startX) > 6) {
            moved = true;
          }
          const idx = indexAt(e.clientX);
          if (idx !== lastHover) {
            lastHover = idx;
            Queue.offerUnsafe(
              queue,
              BlockMarketTerminalState.BlockMarketTerminalMessage.Hovered({ index: idx }),
            );
          }
        };

        const onUp = (e: PointerEvent) => {
          if (!dragging) {
            return;
          }
          dragging = false;
          if (!moved) {
            return;
          }
          const a = indexAt(Math.min(startX, e.clientX));
          const b = indexAt(Math.max(startX, e.clientX));
          if (b - a + 1 >= 8) {
            Queue.offerUnsafe(
              queue,
              BlockMarketTerminalState.BlockMarketTerminalMessage.ZoomedTo({
                from: state.start + a,
                to: state.start + b + 1,
              }),
            );
          }
        };

        const onLeave = () => {
          if (lastHover !== -1) {
            lastHover = -1;
            Queue.offerUnsafe(
              queue,
              BlockMarketTerminalState.BlockMarketTerminalMessage.Hovered({ index: -1 }),
            );
          }
        };

        const onKey = (e: KeyboardEvent) => {
          if (e.ctrlKey || e.metaKey || e.altKey) {
            return;
          }
          const pan = Math.max(1, Math.round(state.shown * 0.2));
          if (e.key === '+' || e.key === '=') {
            e.preventDefault();
            Queue.offerUnsafe(
              queue,
              BlockMarketTerminalState.BlockMarketTerminalMessage.Zoomed({
                factor: 0.7,
                anchor: 0.5,
              }),
            );
          } else if (e.key === '-' || e.key === '_') {
            e.preventDefault();
            Queue.offerUnsafe(
              queue,
              BlockMarketTerminalState.BlockMarketTerminalMessage.Zoomed({
                factor: 1 / 0.7,
                anchor: 0.5,
              }),
            );
          } else if (e.key === 'PageUp') {
            e.preventDefault();
            Queue.offerUnsafe(
              queue,
              BlockMarketTerminalState.BlockMarketTerminalMessage.Panned({ by: -pan }),
            );
          } else if (e.key === 'PageDown') {
            e.preventDefault();
            Queue.offerUnsafe(
              queue,
              BlockMarketTerminalState.BlockMarketTerminalMessage.Panned({ by: pan }),
            );
          } else if (e.key === '0') {
            e.preventDefault();
            Queue.offerUnsafe(
              queue,
              BlockMarketTerminalState.BlockMarketTerminalMessage.Ranged({ win: 65 }),
            );
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            const next = BlockMarketTerminalFormat.clamp(
              (lastHover < 0 ? state.shown - 1 : lastHover) - 1,
              0,
              Math.max(0, state.shown - 1),
            );
            lastHover = next;
            Queue.offerUnsafe(
              queue,
              BlockMarketTerminalState.BlockMarketTerminalMessage.Hovered({ index: next }),
            );
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            const next = BlockMarketTerminalFormat.clamp(
              Math.max(0, lastHover) + 1,
              0,
              Math.max(0, state.shown - 1),
            );
            lastHover = next;
            Queue.offerUnsafe(
              queue,
              BlockMarketTerminalState.BlockMarketTerminalMessage.Hovered({ index: next }),
            );
          }
        };

        node.addEventListener('pointerdown', onDown, listen);
        node.addEventListener('pointermove', onMove, listen);
        node.addEventListener('pointerup', onUp, listen);
        node.addEventListener('pointerleave', onLeave, listen);
        node.addEventListener('keydown', onKey, listen);

        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            state = next;
          }),
        );
      }),
    ),
);
