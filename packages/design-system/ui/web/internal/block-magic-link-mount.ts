import { Effect, Schema } from 'effect';
import { Component, Mount } from 'effect/ui';

/** Moves focus to `[data-step-title]` when `step` changes after the initial render. */
export const magicLinkFocusTitle = Mount.make(
  'BlockMagicLinkFocusTitle',
  { args: { step: Schema.String } },
  (node, args) =>
    Effect.sync(() => {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      const seen = node.dataset['titleStep'];
      node.dataset['titleStep'] = args.step;
      if (seen === undefined || seen === args.step) {
        return;
      }
      const target = node.querySelector('[data-step-title]');
      if (target instanceof HTMLElement) {
        requestAnimationFrame(() => target.focus());
      }
    }).pipe(Effect.as(Component.noop)),
);
