import * as ChoiceState from '@repo/design-system/ui/choice-state';
import { Effect, Match, Schema } from 'effect';
import { Component, Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

export const ChoiceControl = Html.component(ChoiceState.choiceSpec).make({
  ...ChoiceState.choiceState,
  parts: (p, model) => ({
    values: p.props.value ?? model.values,
    button: p.part('button', (button, value: string, disabled: boolean) =>
      disabled ? button : button.on('click', ChoiceState.ChoiceMessage.Pick({ item: value })),
    ),
  }),
});
export type ChoiceRoot<M> = ReturnType<Html.H<M>['div']['attr']>;
export type ChoiceButton<M> = ReturnType<Html.H<M>['button']['attr']>;
export type ChoiceLabel<M> = ReturnType<Html.H<M>['span']['attr']>;

const active = (all: HTMLButtonElement[]) =>
  all.find(
    (item) =>
      item.getAttribute('aria-checked') === 'true' || item.getAttribute('aria-pressed') === 'true',
  );
function destination(key: string, index: number, count: number, rtl: boolean) {
  return Match.value(key).pipe(
    Match.whenOr('Home', 'PageUp', () => 0),
    Match.whenOr('End', 'PageDown', () => count - 1),
    Match.when('ArrowUp', () => (index + count - 1) % count),
    Match.when('ArrowDown', () => (index + 1) % count),
    Match.when('ArrowRight', () => (index + (rtl ? count - 1 : 1)) % count),
    Match.when('ArrowLeft', () => (index + (rtl ? 1 : count - 1)) % count),
    Match.orElse(() => null),
  );
}
/** A single tab stop follows focus inside the group. Arrows also select radios. */
export const choiceNavigation = Mount.make(
  'ChoiceNavigation',
  { args: { mode: Schema.Literals(['radio', 'single', 'multiple']) } },
  (node: unknown, { mode }) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      const items = () =>
        [
          ...node.querySelectorAll<HTMLButtonElement>('button[data-choice-item]:not(:disabled)'),
        ].filter((item) => item.closest('[data-choice-group]') === node);
      let last: HTMLButtonElement | undefined;
      let indicator = active(items());
      const sync = () => {
        const all = items();
        const selected = active(all);
        const focused = all.find((item) => item === node.ownerDocument.activeElement);
        const tabStop =
          focused ?? (last && all.includes(last) ? last : undefined) ?? selected ?? all[0];
        for (const item of all) {
          item.tabIndex = item === tabStop ? 0 : -1;
        }
        node.tabIndex = -1;
        if (mode === 'single' && selected !== indicator) {
          const mark = selected?.querySelector<HTMLElement>('[data-choice-indicator]');
          if (
            selected &&
            mark &&
            indicator?.isConnected &&
            !window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ) {
            const from = indicator.getBoundingClientRect();
            const to = selected.getBoundingClientRect();
            mark.animate(
              [
                {
                  transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scaleX(${to.width ? from.width / to.width : 1})`,
                },
                { transform: 'none' },
              ],
              { duration: 200, easing: 'ease-out' },
            );
          }
          indicator = selected;
        }
      };
      const focus = (event: FocusEvent) => {
        const item = items().find((candidate) => candidate === event.target);
        if (item) {
          last = item;
          sync();
        }
      };
      const key = (event: KeyboardEvent) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
          return;
        }
        const all = items();
        const index = event.target instanceof HTMLButtonElement ? all.indexOf(event.target) : -1;
        if (index === -1) {
          return;
        }
        if (mode === 'radio' && event.key === 'Enter') {
          event.preventDefault();
          return;
        }
        const rtl = getComputedStyle(node).direction === 'rtl';
        const next = destination(event.key, index, all.length, rtl);
        if (next === null) {
          return;
        }
        event.preventDefault();
        const target = all[next];
        target?.focus();
        if (mode === 'radio' && next !== index && event.key.startsWith('Arrow')) {
          target?.click();
        }
      };
      const observer = new MutationObserver(sync);
      observer.observe(node, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['aria-checked', 'aria-pressed', 'disabled'],
      });
      node.addEventListener('focusin', focus);
      node.addEventListener('keydown', key);
      sync();
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          observer.disconnect();
          node.removeEventListener('focusin', focus);
          node.removeEventListener('keydown', key);
        }),
      );
      return yield* Effect.never;
    }).pipe(Effect.scoped),
);
