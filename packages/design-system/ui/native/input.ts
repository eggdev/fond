import { textField } from '@repo/design-system/ui/native/styles/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { InputOptions } from '@repo/design-system/ui/options';

export function input<M>(h: ThemedH<M>, options: InputOptions<M> = {}) {
  const styles = textField(h.reads.theme);
  let field = h.input
    .prop('editable', !options.disabled)
    .prop('keyboardAppearance', 'dark')
    .prop(
      'placeholderTextColor',
      options.disabled ? h.reads.theme.disabledFg : styles.field.placeholderTextColor,
    )
    .style({
      ...styles.field.view,
      ...styles.field.text,
      ...styles[options.size === 'sm' ? 'sm' : 'regular'].view,
      ...(options.disabled && styles.field.disabled),
      ...(options.disabled && { color: h.reads.theme.disabledFg }),
    });
  if (options.keyboardType !== undefined) {
    field = field.prop('keyboardType', options.keyboardType);
  }
  if (options.textContentType !== undefined) {
    field = field.prop('textContentType', options.textContentType);
  }
  if (options.autoComplete !== undefined) {
    field = field.prop('autoComplete', options.autoComplete);
  }
  if (options.autoCorrect !== undefined) {
    field = field.prop('autoCorrect', options.autoCorrect);
  }
  if (options.autoCapitalize !== undefined) {
    field = field.prop('autoCapitalize', options.autoCapitalize);
  }
  if (options.returnKeyType !== undefined) {
    field = field.prop('returnKeyType', options.returnKeyType);
  }
  if (options.onSubmit !== undefined) {
    const { onSubmit } = options;
    field = field.on('submit', ({ value }) => onSubmit(value));
  }
  return field;
}
