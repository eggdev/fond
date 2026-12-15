import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/**
 * Moves focus to the element marked `data-focus="<target>"` inside the node
 * each time `seq` changes, once the view has drawn it. It never runs for the
 * first render.
 */
export const inlineEditFocus = Mount.make(
  'BlockAiInlineEditFocus',
  { args: { seq: Schema.Number, target: Schema.String } },
  (node: unknown, first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      let seen = first.seq;
      let frame = 0;
      yield* Effect.addFinalizer(() => Effect.sync(() => cancelAnimationFrame(frame)));
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq === seen) {
            return;
          }
          seen = next.seq;
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(() =>
            node.querySelector<HTMLElement>(`[data-focus="${next.target}"]`)?.focus(),
          );
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);
