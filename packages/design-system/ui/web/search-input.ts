import type { SearchInputOptions } from '@repo/design-system/ui/field-options';
import { specialty } from '@repo/design-system/ui/styles/specialty-input';
import { icon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import { Effect } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Search, X } from 'lucide';

/** Pressing the clear button returns focus to the field, so it never drops to the page body. */
const RefocusOnClear = Mount.make('DesignSystemSearchInputRefocus', { args: {} }, (node: unknown) =>
  Effect.gen(function* () {
    if (!(node instanceof HTMLElement)) {
      return Component.noop;
    }
    const refocus = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('button') !== null) {
        node.querySelector('input')?.focus();
      }
    };
    node.addEventListener('click', refocus);
    yield* Effect.addFinalizer(() => Effect.sync(() => node.removeEventListener('click', refocus)));
    return Component.noop;
  }).pipe(Effect.scoped),
);

export function searchInput<M>(h: Html.H<M>, options: SearchInputOptions<M> = {}) {
  const { value, onInput, onClear, attrs, className } = options;
  const showClear = Boolean(value && onClear);
  const input = h.input
    .attrs({
      inputmode: 'search',
      enterkeyhint: 'search',
      autocomplete: 'off',
      spellcheck: 'false',
      ...attrs,
    })
    .class(
      stylex.props(specialty.input, specialty.search, showClear && specialty.suffix).className,
      className,
    )
    .on('input', ({ value: next }) => onInput?.(next));
  return h.div
    .class(stylex.props(specialty.relative).className)
    .onMount(RefocusOnClear({}))
    .children(
      h.span
        .attr('aria-hidden', 'true')
        .class(stylex.props(specialty.adorn, specialty.left).className)
        .children(icon(h, { icon: Search, size: 16 })),
      value === undefined ? input : input.value(value),
      showClear &&
        h.button
          .attrs({ type: 'button', 'aria-label': 'Clear search' })
          .class(stylex.props(specialty.adorn, specialty.right).className)
          .on('click', () => onClear?.())
          .children(icon(h, { icon: X, size: 16 })),
    );
}
