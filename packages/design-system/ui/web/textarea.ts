import { textField } from '@repo/design-system/ui/styles/text-field';
import type { TextareaOptions } from '@repo/design-system/ui/text-area-options';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** The bare text area; `mono` draws code in the mono face, with no spell check or capitals. */
export function textarea<M>(h: Html.H<M>, options: TextareaOptions = {}) {
  const mono = options.mono === true;
  return h.textarea
    .class(
      stylex.props(textField.field, textField['multiline'], mono && textField.mono).className,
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
