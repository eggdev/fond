import * as Native from '@effect/ui-native/Native';
import type { IxOtpInputOptions } from '@repo/design-system/ui/ix-otp-input-options';
import * as IxOtpInputState from '@repo/design-system/ui/ix-otp-input-state';
import { ixOtpInput as ixOtpInputStyles } from '@repo/design-system/ui/native/styles/ix-otp-input';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Control = Native.component({
  ...IxOtpInputState.ixOtpSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...IxOtpInputState.ixOtpState,
  view: (h, model) => {
    const { length, mode, status, label, groupEvery, disabled, fill } = h.props;
    const styles = ixOtpInputStyles(h.reads.theme);
    const chars = IxOtpInputState.ixOtpEffectiveChars(h.props, model);
    const value = chars.join('');
    const error = status === 'error';
    const success = status === 'success';
    const hasStatus = IxOtpInputState.ixOtpHasStatus(h.props);
    const statusText = IxOtpInputState.ixOtpStatusMessage(h.props);

    return h.view
      .style({ ...styles.root.view, ...(fill ? styles.rootFill.view : undefined) })
      .children(
        h.view
          .style({ ...styles.group.view, ...(fill ? styles.groupFill.view : undefined) })
          .children(
            globalThis.Array.from({ length }, (_, index) => {
              const char = chars[index] ?? '';
              const active = model.focused === index;
              const hasGap = groupEvery > 0 && index > 0 && index % groupEvery === 0;
              const showCaret = active && !char && !disabled;

              return h.view
                .key(`cell-${index}`)
                .prop('pointerEvents', 'none')
                .prop('importantForAccessibility', 'no-hide-descendants')
                .prop('accessibilityElementsHidden', true)
                .style({
                  ...styles.cell.view,
                  ...(fill ? styles.cellFill.view : undefined),
                  ...(hasGap ? styles.cellGap.view : undefined),
                  ...(char.length > 0 ? styles.cellFilled.view : undefined),
                  ...(active ? styles.cellActive.view : undefined),
                  ...(error ? styles.cellError.view : undefined),
                  ...(success ? styles.cellSuccess.view : undefined),
                  ...(disabled ? styles.cellDisabled.view : undefined),
                })
                .children(
                  Boolean(char) && h.text.style(styles.glyph.text).children(char),
                  showCaret && h.view.style(styles.caret.view),
                );
            }),
            h.input
              .key('field')
              .value(value)
              .prop('editable', !disabled)
              .prop('maxLength', length)
              .prop('keyboardType', mode === 'numeric' ? 'number-pad' : 'default')
              .prop('selectionColor', 'transparent')
              .prop('autoCorrect', false)
              .prop('autoCapitalize', 'none')
              .prop('accessibilityLabel', label)
              .prop('accessibilityHint', hasStatus ? statusText : undefined)
              .style({ ...styles.nativeField.view, ...styles.nativeField.text })
              .on('input', ({ value: next }) =>
                IxOtpInputState.ixOtpMessage.ReplacedAll({ text: next }),
              )
              .on('focus', () =>
                IxOtpInputState.ixOtpMessage.Focused({ index: Math.min(value.length, length - 1) }),
              )
              .on('blur', IxOtpInputState.ixOtpMessage.Blurred()),
          ),
        hasStatus &&
          h.text
            .prop('accessibilityLiveRegion', 'polite')
            .style({
              ...styles.status.text,
              ...(error ? styles.statusError.text : undefined),
              ...(success ? styles.statusSuccess.text : undefined),
            })
            .children(statusText),
      );
  },
});

export function ixOtpInput<M>(h: ThemedH<M>, options: IxOtpInputOptions<M> = {}) {
  return Control(h, IxOtpInputState.ixOtpBindings(options));
}
