import { Effect, Schema } from 'effect';
import { Component, Mount } from 'effect/ui';

/** Moves focus to `[data-step-title]` when `seq` changes after the initial render. */
export const loginFocusTitle = Mount.make(
  'BlockLoginFocusTitle',
  { args: { seq: Schema.Number } },
  (node, args) =>
    Effect.sync(() => {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      const seen = node.dataset['titleSeq'];
      node.dataset['titleSeq'] = String(args.seq);
      if (seen === undefined || Number(seen) === args.seq) {
        return;
      }
      const target = node.querySelector('[data-step-title]');
      if (target instanceof HTMLElement) {
        requestAnimationFrame(() => target.focus());
      }
    }).pipe(Effect.as(Component.noop)),
);
