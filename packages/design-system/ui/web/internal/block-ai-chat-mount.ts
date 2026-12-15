import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/**
 * Keeps the chat log at its end while it grows (smoothly, unless the person
 * asked for less motion) and focuses the edit field when `edit` changes to a
 * turn: the field is marked `data-autofocus`.
 */
export const chatMount = Mount.make(
  'BlockAiChatMount',
  { args: { count: Schema.Number, edit: Schema.Number } },
  (node: unknown, first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      let frame = 0;
      const settle = (smooth: boolean, focus: boolean) => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const log = node.querySelector<HTMLElement>('[role="log"]');
          const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          log?.scrollTo({ top: log.scrollHeight, behavior: smooth && !reduce ? 'smooth' : 'auto' });
          if (focus) {
            node.querySelector<HTMLElement>('[data-autofocus]')?.focus();
          }
        });
      };
      yield* Effect.addFinalizer(() => Effect.sync(() => cancelAnimationFrame(frame)));
      settle(false, false);
      let { count, edit: seen } = first;
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          const focus = next.edit !== seen && next.edit !== 0;
          const grew = next.count !== count;
          ({ count, edit: seen } = next);
          if (grew || focus) {
            settle(true, focus);
          }
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);
