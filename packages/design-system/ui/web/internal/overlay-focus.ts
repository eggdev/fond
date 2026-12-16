import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

const frames = 12;

/**
 * Selects the text of the field a dialog focuses when it opens, as Radix's focus scope does.
 * The kit moves focus a frame or two after mount, so it watches for a few frames.
 */
export const overlayFocus = Mount.make(
  'OverlayFocus',
  { args: { open: Schema.Boolean } },
  (node: unknown, _args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      let frame = 0;
      let seen = 0;
      const attempt = () => {
        const active = node.ownerDocument.activeElement;
        if (
          (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) &&
          node.contains(active)
        ) {
          active.select();
          return;
        }
        seen += 1;
        if (seen < frames) {
          frame = requestAnimationFrame(attempt);
        }
      };
      frame = requestAnimationFrame(attempt);
      yield* Effect.addFinalizer(() => Effect.sync(() => cancelAnimationFrame(frame)));
      yield* Stream.runDrain(changes);
      return Component.noop;
    }).pipe(Effect.scoped),
);
