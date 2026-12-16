import { Effect } from 'effect';
import { Component, Mount } from 'effect/ui';

/** The field takes focus when editing starts. */
export const FocusOnMount = Mount.make(
  'DesignSystemInlineEditFocus',
  { args: {} },
  (node: unknown) =>
    Effect.sync(() => {
      if (node instanceof HTMLElement) {
        node.focus();
      }
      return Component.noop;
    }),
);
