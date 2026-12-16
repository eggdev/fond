import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

export const viewportFade = Mount.make(
  'ThinkingViewportFade',
  { args: { capped: Schema.Boolean, scrollable: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (typeof HTMLElement === 'undefined' || !(node instanceof HTMLElement)) {
        return Component.noop;
      }
      let current = args;
      const apply = () => {
        const top = !current.scrollable || node.scrollTop > 1;
        const bottom =
          !current.scrollable || node.scrollHeight - node.scrollTop - node.clientHeight > 1;
        node.style.maskImage = current.capped
          ? `linear-gradient(to bottom, transparent 0, oklch(0 0 0) ${top ? 16 : 0}px, oklch(0 0 0) calc(100% - ${bottom ? 16 : 0}px), transparent 100%)`
          : 'none';
      };
      let frame = 0;
      const update = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(apply);
      };
      apply();
      node.addEventListener('scroll', update, { passive: true });
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          cancelAnimationFrame(frame);
          node.removeEventListener('scroll', update);
        }),
      );
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.scrollable && !current.scrollable) {
            node.scrollTop = 0;
          }
          current = next;
          apply();
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);
