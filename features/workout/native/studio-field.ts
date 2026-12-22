import { FieldFocus } from '@features/workout/native/presentation/field-focus';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { field } from '@repo/design-system/ui/native/field';
import { textField } from '@repo/design-system/ui/native/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TextFieldOptions } from '@repo/design-system/ui/options';

const { nativeMetrics: m } = NativeTokens;

export function studioField<M>(
  h: ThemedH<M>,
  options: TextFieldOptions<M> & {
    readonly placeholder: string;
    readonly decimal?: boolean;
    readonly error?: string | null;
    readonly onSubmit?: M | undefined;
    readonly returnKeyType?: 'send' | 'done';
  },
) {
  const input = textField(h, options)
    .placeholder(options.placeholder)
    .prop('returnKeyType', options.returnKeyType ?? 'done');
  const control = options.decimal ? input.prop('keyboardType', 'decimal-pad') : input;
  const submitted =
    options.onSubmit === undefined ? control : control.on('submit', options.onSubmit);
  return FieldFocus(h, {
    key: options.label,
    view: (parts) =>
      field(h, {
        label: options.label,
        error: options.error ?? undefined,
        children: parts.input(submitted).style({
          minHeight: m.rowHeight,
          ...(parts.focused && { borderColor: h.reads.theme.focus }),
        }),
      }),
  });
}
