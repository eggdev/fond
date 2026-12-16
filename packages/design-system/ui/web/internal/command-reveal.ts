import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/** Keeps the selected item of a command in view, as cmdk scrolls it after each move and search. */
export const commandReveal = Mount.make(
  'CommandReveal',
  { args: { value: Schema.String, search: Schema.String } },
  (node: unknown, _args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      const reveal = () => {
        const item = node.querySelector<HTMLElement>('[role="option"][aria-selected="true"]');
        if (item === null) {
          return;
        }
        if (item.parentElement?.firstElementChild === item) {
          item.closest('[role="presentation"]')?.firstElementChild?.scrollIntoView({
            block: 'nearest',
          });
        }
        item.scrollIntoView({ block: 'nearest' });
      };
      const frame = requestAnimationFrame(reveal);
      yield* Effect.addFinalizer(() => Effect.sync(() => cancelAnimationFrame(frame)));
      yield* Stream.runForEach(changes, () => Effect.sync(() => requestAnimationFrame(reveal)));
      return Component.noop;
    }).pipe(Effect.scoped),
);
