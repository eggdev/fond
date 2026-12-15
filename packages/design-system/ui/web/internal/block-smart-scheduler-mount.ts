import { Schema, Stream, Effect } from 'effect';
import { Component, Mount } from 'effect/ui';

/** Moves focus to `[data-focus="<target>"]` inside the node when `seq` changes. */
export const focusMover = Mount.make(
  'BlockSmartSchedulerFocusMover',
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

/** Writes `text` to the clipboard each time `seq` increments. */
export const copyText = Mount.make(
  'BlockSmartSchedulerCopy',
  { args: { seq: Schema.Number, text: Schema.String } },
  (_node: unknown, first, changes) =>
    Effect.gen(function* () {
      let seen = first.seq;
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq === seen) {
            return;
          }
          seen = next.seq;
          void navigator.clipboard?.writeText(next.text).catch(() => false);
        }),
      );
    }).pipe(Effect.as(Component.noop)),
);
