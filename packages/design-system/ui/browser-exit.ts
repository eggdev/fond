import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

export function guardExit(win: Window) {
  // A pending write and an unsaved editor can overlap, so each owns its listener.
  const warn = (event: BeforeUnloadEvent) => {
    if (event.currentTarget === win) {
      event.preventDefault();
    }
  };
  return (active: boolean) => {
    if (active) {
      win.addEventListener('beforeunload', warn);
    } else {
      win.removeEventListener('beforeunload', warn);
    }
  };
}

/** A page unload would lose writes that have not been acknowledged yet. */
export const pendingWrites = Mount.make(
  'WorkspacePending',
  { args: { active: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement) || !node.ownerDocument.defaultView) {
        return Component.noop;
      }
      const guard = guardExit(node.ownerDocument.defaultView);
      guard(args.active);
      yield* Effect.addFinalizer(() => Effect.sync(() => guard(false)));
      yield* Stream.runForEach(changes, ({ active }) => Effect.sync(() => guard(active)));
      return Component.noop;
    }).pipe(Effect.scoped),
);
