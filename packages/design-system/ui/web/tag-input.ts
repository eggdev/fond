import type { TagInputOptions } from '@repo/design-system/ui/field-options';
import * as SpecialtyInput from '@repo/design-system/ui/specialty-input';
import { specialty } from '@repo/design-system/ui/styles/specialty-input';
import { icon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import { Effect } from 'effect';
import { Component, Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { X } from 'lucide';

const focus = Mount.make('TagInputFocus', {}, (node: unknown) =>
  Effect.gen(function* () {
    if (!(node instanceof HTMLElement)) {
      return Component.noop;
    }
    const press = (e: MouseEvent) => {
      if (e.target instanceof Element && !e.target.closest('button')) {
        node.querySelector('input')?.focus();
      }
    };
    node.addEventListener('click', press);
    yield* Effect.addFinalizer(() => Effect.sync(() => node.removeEventListener('click', press)));
    return yield* Effect.never;
  }).pipe(Effect.scoped),
);
const Control = Html.component(SpecialtyInput.tagSpec).make({
  ...SpecialtyInput.tagState,
  view: (h, model) => {
    const { value, placeholder, maxTags, disabled, attrs, className } = h.props;
    return h.div
      .class(
        stylex.props(specialty.shell, specialty.tagBox, disabled && specialty.disabled).className,
        className,
      )
      .onMount(focus())
      .children(
        value.map((tag) =>
          h.span
            .key(tag)
            .class(stylex.props(specialty.chip).className)
            .children(
              tag,
              !disabled &&
                h.button
                  .attrs({ type: 'button', 'aria-label': `Remove ${tag}` })
                  .class(stylex.props(specialty.remove).className)
                  .on('click', SpecialtyInput.tagMessage.Remove({ tag }))
                  .children(icon(h, { icon: X, size: 12 })),
            ),
        ),
        h.input
          .attrs(attrs)
          .attr('placeholder', value.length ? undefined : placeholder)
          .disabled(disabled || (maxTags !== undefined && value.length >= maxTags))
          .value(model.input)
          .class(stylex.props(specialty.plain, specialty.tagEntry).className)
          .on('input', ({ value: input }) => SpecialtyInput.tagMessage.Typed({ input }))
          .on('blur', SpecialtyInput.tagMessage.Add({}))
          .on(
            'keydown',
            ({ key, composing }) => {
              if (composing) {
                return;
              }
              if (key === 'Enter' || key === ',') {
                return SpecialtyInput.tagMessage.Add({});
              }
              return key === 'Backspace' && !model.input && value.length
                ? SpecialtyInput.tagMessage.RemoveLast()
                : undefined;
            },
            { preventDefault: true },
          ),
      );
  },
});
export function tagInput<M>(h: Html.H<M>, options: TagInputOptions<M> = {}) {
  return Control(h, SpecialtyInput.tagBindings(options));
}
