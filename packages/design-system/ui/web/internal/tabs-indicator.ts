import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/**
 * Tells a tab list where its active tab is. It writes `--tab-x` and `--tab-w`
 * on the list, in pixels from the list's padding box, and `tabs-motion.stylex.ts`
 * slides an indicator to them. The first measurement runs in the patch that
 * draws the list, before the first paint, so the indicator starts in place.
 */
export const tabsIndicator = Mount.make(
  'TabsIndicator',
  { args: { active: Schema.NullOr(Schema.String) } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      let { active } = args;
      const place = () => {
        const tab = [...node.querySelectorAll<HTMLElement>('[role="tab"]')].find(
          (candidate) => candidate.dataset['value'] === active,
        );
        if (tab === undefined) {
          node.style.removeProperty('--tab-w');
          return;
        }
        const list = node.getBoundingClientRect();
        const rect = tab.getBoundingClientRect();
        node.style.setProperty('--tab-x', `${rect.left - list.left - node.clientLeft}px`);
        node.style.setProperty('--tab-w', `${rect.width}px`);
      };
      place();
      const observer = new ResizeObserver(place);
      observer.observe(node);
      for (const tab of node.querySelectorAll('[role="tab"]')) {
        observer.observe(tab);
      }
      yield* Effect.addFinalizer(() => Effect.sync(() => observer.disconnect()));
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          ({ active } = next);
          place();
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);
