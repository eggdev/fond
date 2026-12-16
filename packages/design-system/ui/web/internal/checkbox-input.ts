import { checks } from '@repo/design-system/ui/styles/checkbox';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

/** A native checkbox carries the button's value and validity in its enclosing form. */
export const CheckboxInput = Mount.make(
  'DesignSystemCheckboxInput',
  {
    args: {
      type: Schema.optional(Schema.Literals(['checkbox', 'radio'])),
      checked: Schema.Boolean,
      mixed: Schema.Boolean,
      disabled: Schema.Boolean,
      required: Schema.Boolean,
      value: Schema.String,
      name: Schema.optional(Schema.String),
    },
  },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLButtonElement) || node.form === null) {
        return;
      }
      const input = node.ownerDocument.createElement('input');
      input.type = args.type ?? 'checkbox';
      input.tabIndex = -1;
      input.setAttribute('aria-hidden', 'true');
      input.className = stylex.props(checks.input, checks.formProxy).className ?? '';
      input.addEventListener('invalid', () => node.focus());
      const sync = (next: typeof args) => {
        const changed = input.checked !== next.checked || input.indeterminate !== next.mixed;
        input.checked = next.checked;
        input.indeterminate = next.mixed;
        input.required = next.required;
        input.disabled = next.disabled;
        input.value = next.value;
        if (next.name === undefined) {
          input.removeAttribute('name');
        } else {
          input.name = next.name;
        }
        return changed;
      };
      sync(args);
      node.after(input);
      yield* Effect.addFinalizer(() => Effect.sync(() => input.remove()));
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (sync(next)) {
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }),
      );
    }).pipe(Effect.as(Component.noop), Effect.scoped),
);
