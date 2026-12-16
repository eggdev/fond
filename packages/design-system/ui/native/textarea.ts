import { textField } from '@repo/design-system/ui/native/styles/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TextareaOptions } from '@repo/design-system/ui/text-area-options';

/** The bare text area; `mono` draws code in the mono face, with no autocorrect or capitals. */
export function textarea<M>(h: ThemedH<M>, options: TextareaOptions = {}) {
  const styles = textField(h.reads.theme);
  const mono = options.mono === true;
  return h.input
    .prop('multiline', true)
    .style({ textAlignVertical: 'top' })
    .prop('editable', !options.disabled)
    .prop('autoCorrect', mono ? false : undefined)
    .prop('autoCapitalize', mono ? 'none' : undefined)
    .prop(
      'placeholderTextColor',
      options.disabled ? h.reads.theme.disabledFg : styles.field.placeholderTextColor,
    )
    .style({
      ...styles.field.view,
      ...styles.field.text,
      ...styles['multiline'].view,
      ...(mono && styles.mono.text),
      ...(options.disabled && styles.field.disabled),
      ...(options.disabled && { color: h.reads.theme.disabledFg }),
    });
}
