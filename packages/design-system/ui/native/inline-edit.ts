import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { InlineEditOptions } from '@repo/design-system/ui/inline-edit-options';
import * as InlineEditState from '@repo/design-system/ui/inline-edit-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { inlineEdit as inlineEditStyles } from '@repo/design-system/ui/native/styles/inline-edit';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';
import { Check, Pencil, X } from 'lucide';

type Content = View.Input<never, never>;
type Host = ThemedH<never>;
/** `renderValue` builds the shown value with the component's own view helper. */
const shown = (render: unknown, h: unknown, value: string): Content =>
  typeof render === 'function' ? render(h, value) : value;

const Control = Native.component({
  ...InlineEditState.inlineEditSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...InlineEditState.inlineEditState,
  view: (h, model) => {
    const { value, placeholder, disabled, className, renderValue } = h.props;
    const styles = inlineEditStyles(h.reads.theme);
    const { theme } = h.reads;
    if (model.editing) {
      return h.view
        .prop('className', className)
        .style(styles.editing.view)
        .children(
          h.input
            .value(model.draft)
            .prop('placeholder', placeholder)
            .prop('placeholderTextColor', styles.input.placeholderTextColor)
            .prop('accessibilityLabel', placeholder)
            .prop('autoFocus', true)
            .prop('returnKeyType', 'done')
            .prop('submitBehavior', 'submit')
            .style({ ...styles.input.view, ...styles.input.text })
            .on('input', ({ value: next }: { value: string }) =>
              InlineEditState.EditMessage.Typed({ value: next }),
            )
            .on('submit', () => InlineEditState.EditMessage.Confirmed()),
          Pressable(h, { onPress: InlineEditState.EditMessage.Confirmed() })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', h.props.confirmLabel)
            .style({ ...styles.action.view, ...styles.confirm.view })
            .children(icon(h, { icon: Check, size: 14, color: theme.onAccent })),
          Pressable(h, { onPress: InlineEditState.EditMessage.Cancelled() })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', h.props.cancelLabel)
            .style({ ...styles.action.view, ...styles.cancel.view })
            .children(icon(h, { icon: X, size: 14, color: theme.fgMuted })),
        );
    }
    return Pressable(h, { onPress: InlineEditState.EditMessage.Edited(), props: { disabled } })
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', value || placeholder)
      .prop('accessibilityState', { disabled })
      .prop('className', className)
      .style({ ...styles.display.view, ...(disabled && styles.locked.view) })
      .children(
        h.text
          .prop('numberOfLines', 1)
          .style({ ...styles.display.text, ...(!value && styles.empty.text) })
          .children(renderValue ? shown(renderValue, h, value) : value || placeholder),
        !disabled && icon(h, { icon: Pencil, size: 14, color: theme.fgMuted }),
      );
  },
});

/**
 * Tap-to-edit text with confirm and cancel actions. The return key and the
 * check button confirm, the cross button cancels, and the field takes focus
 * when editing starts. Native shows the pencil all the time, since it has no
 * hover; `renderValue` returns text content.
 */
export function inlineEdit<M>(h: ThemedH<M>, options: InlineEditOptions<M, Host, Content>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value: options.value,
      placeholder: options.placeholder ?? 'Click to edit',
      confirmLabel: options.labels?.confirm ?? 'Confirm',
      cancelLabel: options.labels?.cancel ?? 'Cancel',
      disabled: options.disabled === true,
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.inputClassName === undefined ? {} : { inputClassName: options.inputClassName }),
      ...(options.renderValue === undefined ? {} : { renderValue: options.renderValue }),
    },
    onEmit: {
      Confirmed: ({ value }) => options.onConfirm(value),
      Cancelled: () => options.onCancel?.(),
    },
  });
}
