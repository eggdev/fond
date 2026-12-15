import { input } from '@repo/design-system/ui/native/input';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TextFieldOptions } from '@repo/design-system/ui/options';

export function textField<M>(h: ThemedH<M>, options: TextFieldOptions<M>) {
  let field = input(h, { disabled: options.disabled })
    .value(options.value)
    .placeholder(options.label)
    .prop('accessibilityLabel', options.label)
    .prop('secureTextEntry', options.kind === 'password')
    .prop('editable', !options.disabled)
    .prop('maxLength', options.maxLength ?? 200)
    .on('input', ({ value }) => options.onUpdate(value));
  if (options.kind === 'email') {
    field = field.prop('keyboardType', 'email-address').prop('autoCapitalize', 'none');
  } else if (options.kind === 'password') {
    field = field.prop('autoCapitalize', 'none');
  }
  return field;
}
