import { textField } from '@repo/design-system/ui/styles/text-field';
import type { TextareaOptions } from '@repo/design-system/ui/text-area-options';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** The bare text area; `mono` draws code in the mono face, `borderless` fits inside composer cards. */
export function textarea<M>(h: Html.H<M>, options: TextareaOptions = {}) {
  const mono = options.mono === true;
  const borderless = options.borderless === true;
  return h.textarea
    .class(
      borderless
        ? 'w-full resize-none border-0 bg-transparent p-0 text-body text-fg placeholder:text-fg-muted focus:outline-none disabled:text-disabled-fg'
        : stylex.props(textField.field, textField['multiline'], mono && textField.mono).className,
      options.className,
    )
    .attrs({
      spellcheck: mono ? 'false' : undefined,
      autocapitalize: mono ? 'off' : undefined,
      // Safari corrects words as the user types unless told not to.
      autocorrect: mono ? 'off' : undefined,
    })
    .disabled(options.disabled === true);
}
