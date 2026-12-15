import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/**
 * Focus follows the request in front: each time `seq` changes, the element
 * marked `data-focus="detail"` takes focus once the view has drawn it.
 */
export const focusFollows = Mount.make(
  'BlockApprovalsFocusFollows',
  { args: { seq: Schema.Number } },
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
            node.querySelector<HTMLElement>('[data-focus="detail"]')?.focus(),
          );
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);

/** Focuses the element it is mounted on, as a field opens for editing. */
export const focusSelf = Mount.make(
  'BlockApprovalsFocusSelf',
  { args: {} },
  (node: unknown, _args, changes) =>
    Effect.gen(function* () {
      if (node instanceof HTMLElement) {
        const frame = requestAnimationFrame(() => node.focus());
        yield* Effect.addFinalizer(() => Effect.sync(() => cancelAnimationFrame(frame)));
      }
      yield* Stream.runDrain(changes);
      return Component.noop;
    }).pipe(Effect.scoped),
);
