import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { textField } from '@repo/design-system/ui/native/styles/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TextareaOptions } from '@repo/design-system/ui/text-area-options';

/** The bare text area; `mono` draws code in the mono face, `borderless` fits inside composer cards. */
export function textarea<M>(h: ThemedH<M>, options: TextareaOptions = {}) {
  const styles = textField(h.reads.theme);
  const mono = options.mono === true;
  const borderless = options.borderless === true;
  const space = NativeTokens.nativeMetrics.spacing;
  return h.input
    .prop('multiline', true)
    .style({ textAlignVertical: 'top' })
    .prop('editable', !options.disabled)
    .prop('scrollEnabled', borderless ? true : undefined)
    .prop('keyboardAppearance', 'dark')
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
      ...(borderless && {
        borderWidth: 0,
        borderRadius: 0,
        backgroundColor: 'transparent',
        paddingHorizontal: 0,
        paddingVertical: 0,
        paddingTop: 0,
        paddingBottom: 0,
        minHeight: space * 9,
        maxHeight: space * 30,
        fontSize: NativeTokens.nativeMetrics.textBody,
        lineHeight: NativeTokens.nativeMetrics.labelLineHeight,
      }),
      ...(mono && styles.mono.text),
      ...(options.disabled && styles.field.disabled),
      ...(options.disabled && { color: h.reads.theme.disabledFg }),
    });
}
