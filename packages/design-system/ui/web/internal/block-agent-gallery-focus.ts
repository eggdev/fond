import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/**
 * Moves focus to the element marked `data-focus="<target>"` inside the node
 * each time `seq` changes, and never on the first render. Closing a panel puts
 * focus back on the button that opened it.
 */
export const FocusMover = Mount.make(
  'AgentGalleryFocusMover',
  { args: { seq: Schema.Number, target: Schema.String } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      let { seq } = args;
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq === seq) {
            return;
          }
          ({ seq } = next);
          if (next.target === '') {
            return;
          }
          requestAnimationFrame(() => {
            node.querySelector<HTMLElement>(`[data-focus="${next.target}"]`)?.focus();
          });
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);
