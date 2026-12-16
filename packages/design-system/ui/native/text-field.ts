import { input } from '@repo/design-system/ui/native/input';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TextFieldOptions } from '@repo/design-system/ui/options';

export function textField<M>(h: ThemedH<M>, options: TextFieldOptions<M>) {
  const isEmail = options.kind === 'email';
  const isPassword = options.kind === 'password';
  let defaultAutoCapitalize = options.autoCapitalize;
  if (defaultAutoCapitalize === undefined && (isEmail || isPassword)) {
    defaultAutoCapitalize = 'none';
  }
  let defaultAutoCorrect = options.autoCorrect;
  if (defaultAutoCorrect === undefined && (isEmail || isPassword)) {
    defaultAutoCorrect = false;
  }
  return input(h, {
    disabled: options.disabled,
    keyboardType: options.keyboardType ?? (isEmail ? 'email-address' : undefined),
    textContentType: options.textContentType ?? (isEmail ? 'emailAddress' : undefined),
    autoComplete: options.autoComplete ?? (isEmail ? 'email' : undefined),
    autoCorrect: defaultAutoCorrect,
    autoCapitalize: defaultAutoCapitalize,
    returnKeyType: options.returnKeyType,
    onSubmit: options.onSubmit,
  })
    .value(options.value)
    .placeholder(options.label)
    .prop('accessibilityLabel', options.label)
    .prop('secureTextEntry', isPassword)
    .prop('editable', !options.disabled)
    .prop('maxLength', options.maxLength ?? 200)
    .on('input', ({ value }) => options.onUpdate(value));
}
