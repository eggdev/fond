import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/** Moves focus to `[data-focus="<target>"]` inside the node each time `seq` changes. */
export const searchFocusMover = Mount.make(
  'BlockAiSearchBarFocusMover',
  { args: { seq: Schema.Number, target: Schema.String } },
  (node: unknown, first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      let seen = first.seq;
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq === seen || next.target === '') {
            return;
          }
          seen = next.seq;
          requestAnimationFrame(() => {
            for (const item of node.querySelectorAll<HTMLElement>('[data-focus]')) {
              if (item.dataset['focus'] === next.target) {
                item.focus();
                return;
              }
            }
          });
        }),
      );
    }).pipe(Effect.as(Component.noop)),
);
