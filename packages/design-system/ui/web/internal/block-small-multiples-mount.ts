import * as BlockSmallMultiplesData from '@repo/design-system/ui/block-small-multiples-data';
import * as BlockSmallMultiplesState from '@repo/design-system/ui/block-small-multiples-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/** Reports the week under the pointer on any plot; leaving clears it. */
export const plotPointer = Mount.makeStream(
  'BlockSmallMultiplesPlot',
  { args: { weeks: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockSmallMultiplesState.BlockSmallMultiplesMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        let { weeks } = first;
        let last = -2;
        const abort = new AbortController();

        const send = (week: number) => {
          if (week === last) {
            return;
          }
          last = week;
          Queue.offerUnsafe(
            queue,
            BlockSmallMultiplesState.BlockSmallMultiplesMessage.Hovered({ week }),
          );
        };
        const move = (e: PointerEvent) => {
          const box = node.getBoundingClientRect();
          if (box.width <= 0) {
            return;
          }
          send(
            BlockSmallMultiplesData.clamp(
              Math.round(((e.clientX - box.left) / box.width) * (weeks - 1)),
              0,
              weeks - 1,
            ),
          );
        };
        const leave = () => send(-1);

        node.addEventListener('pointermove', move, { signal: abort.signal });
        node.addEventListener('pointerdown', move, { signal: abort.signal });
        node.addEventListener('pointerleave', leave, { signal: abort.signal });

        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runForEach(changes, ({ weeks: nextWeeks }) =>
          Effect.sync(() => {
            weeks = nextWeeks;
          }),
        );
      }),
    ),
);

/** Cells slide to their new places when the sort changes (FLIP on `[data-cell]`). */
export const reorderGrid = Mount.make(
  'BlockSmallMultiplesReorder',
  { args: { order: Schema.String } },
  (node: unknown, _first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      const rects = () => {
        const map = new Map<string, DOMRect>();
        for (const el of node.querySelectorAll<HTMLElement>('[data-cell]')) {
          const name = el.dataset['cell'];
          if (name !== undefined) {
            map.set(name, el.getBoundingClientRect());
          }
        }
        return map;
      };
      let before = rects();
      yield* Stream.runForEach(changes, () =>
        Effect.sync(() => {
          const after = rects();
          const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
          if (!reduced) {
            for (const el of node.querySelectorAll<HTMLElement>('[data-cell]')) {
              const name = el.dataset['cell'];
              if (name === undefined) {
                continue;
              }
              const from = before.get(name);
              const to = after.get(name);
              if (!from || !to) {
                continue;
              }
              const dx = from.left - to.left;
              const dy = from.top - to.top;
              if (dx === 0 && dy === 0) {
                continue;
              }
              el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
                duration: 380,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              });
            }
          }
          before = after;
        }),
      );
    }).pipe(Effect.as(Component.noop)),
);
