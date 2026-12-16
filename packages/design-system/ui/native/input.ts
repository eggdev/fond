import { textField } from '@repo/design-system/ui/native/styles/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { InputOptions } from '@repo/design-system/ui/options';

export function input<M>(h: ThemedH<M>, options: InputOptions = {}) {
  const styles = textField(h.reads.theme);
  return h.input
    .prop('editable', !options.disabled)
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
}
