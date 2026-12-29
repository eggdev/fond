import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

// These screens share a route, so browser navigation cannot reset the scroll position.
export const revealView = Mount.make(
  'WorkoutRevealView',
  { args: { mode: Schema.String } },
  (node: unknown, _args, changes) =>
    Stream.runForEach(changes, () =>
      Effect.sync(() => {
        if (node instanceof HTMLElement) {
          node.scrollIntoView({ block: 'start', behavior: 'instant' });
          node.focus({ preventScroll: true });
        }
      }),
    ).pipe(Effect.as(Component.noop)),
);
