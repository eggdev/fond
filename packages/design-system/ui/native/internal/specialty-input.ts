import type { InputAttributes } from '@repo/design-system/ui/field-options';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function nativeInput<M>(h: ThemedH<M>, attrs: InputAttributes = {}) {
  const input = h.input
    .prop('editable', attrs['disabled'] === undefined && attrs['readonly'] === undefined)
    .prop('nativeID', attrs['id'])
    .prop('testID', attrs['data-testid'])
    .prop('accessibilityLabel', attrs['aria-label'] ?? attrs['placeholder'])
    .prop('placeholder', attrs['placeholder'])
    .prop('accessibilityHint', attrs['aria-description'])
    .prop('autoFocus', attrs['autofocus'] !== undefined);
  const max = Number(attrs['maxlength']);
  const limited = Number.isInteger(max) && max >= 0 ? input.prop('maxLength', max) : input;
  return attrs['value'] === undefined ? limited : limited.value(attrs['value']);
}
