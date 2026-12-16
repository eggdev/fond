import type { LabelOptions } from '@repo/design-system/ui/field-options';
import { field } from '@repo/design-system/ui/styles/field';
import * as stylex from '@stylexjs/stylex';
import { Effect } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';

const down = (event: MouseEvent) => {
  if (event.detail > 1 && !event.defaultPrevented) {
    event.preventDefault();
  }
};

const preventDoubleSelection = Mount.make('LabelPreventDoubleSelection', {}, (node: unknown) =>
  Effect.gen(function* () {
    if (!(node instanceof HTMLElement)) {
      return Component.noop;
    }
    node.addEventListener('mousedown', down);
    yield* Effect.addFinalizer(() =>
      Effect.sync(() => node.removeEventListener('mousedown', down)),
    );
    return yield* Effect.never;
  }).pipe(Effect.scoped),
);

export function label<M>(h: Html.H<M>, options: LabelOptions = {}) {
  return h.label
    .attr('for', options.htmlFor)
    .class(
      stylex.props(field.label, options.disabled && field.disabledLabel).className,
      options.className,
    )
    .onMount(preventDoubleSelection());
}
