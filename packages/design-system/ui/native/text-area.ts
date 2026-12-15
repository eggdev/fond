import { field } from '@repo/design-system/ui/native/field';
import { textarea } from '@repo/design-system/ui/native/textarea';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TextAreaOptions } from '@repo/design-system/ui/options';
import * as UiTextAreaOptions from '@repo/design-system/ui/text-area-options';

/**
 * A multi-line text field inside `Field`: a visible label, the box, and the
 * description or the error under it, with a count when it has a limit. With
 * `returnKeySends` and `onSubmit`, the return key sends instead of adding a line.
 */
export function textArea<M>(h: ThemedH<M>, options: TextAreaOptions<M>) {
  const { maxLength } = options;
  const onSubmit = options.returnKeySends === true ? options.onSubmit : undefined;
  const disabled = options.disabled === true;
  const box = textarea(h, { disabled, mono: options.mono })
    .value(options.value)
    .placeholder(options.placeholder)
    .prop('accessibilityLabel', options.hideLabel === true ? options.label : undefined)
    .prop('multiline', true)
    .prop('numberOfLines', options.rows ?? 4)
    .prop('editable', !disabled)
    .prop('maxLength', maxLength)
    .prop('autoFocus', options.autoFocus === true)
    .prop('accessibilityState', { disabled })
    .prop('submitBehavior', onSubmit === undefined ? 'newline' : 'submit')
    .prop('returnKeyType', onSubmit === undefined ? 'default' : 'send')
    .on('input', ({ value }) => options.onUpdate(value));
  return field(h, {
    htmlFor: options.id ?? h.id('text-area', options.label),
    label: options.hideLabel === true ? undefined : options.label,
    description: options.description,
    error: options.error,
    required: options.required,
    optional: options.optional,
    disabled,
    count:
      maxLength !== undefined && options.showCount !== false
        ? UiTextAreaOptions.textAreaCount(options.value, maxLength, options.locale)
        : undefined,
    children: onSubmit === undefined ? box : box.on('submit', () => onSubmit),
  });
}
