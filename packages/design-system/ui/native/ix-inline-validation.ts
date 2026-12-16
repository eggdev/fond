import { LayoutAnimation } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as IxFloatingLabelState from '@repo/design-system/ui/ix-floating-label-state';
import type { IxInlineValidationOptions } from '@repo/design-system/ui/ix-inline-validation-options';
import * as IxInlineValidationState from '@repo/design-system/ui/ix-inline-validation-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixInlineValidation as ixInlineValidationStyles } from '@repo/design-system/ui/native/styles/ix-inline-validation';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const IxInlineValidationControl = Native.component({
  ...IxInlineValidationState.ixInlineValidationSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({
    touched: false,
    focused: false,
    status: 'idle' as const,
    error: null,
    message: '',
  }),
  update: {
    ChangedInput: ($, { value }) =>
      $.emit(IxInlineValidationState.ixInlineValidationEvents.Changed({ value })),
    FocusedInput: ($) => ($.model.focused ? $.model : $.evolve({ focused: true })),
    BlurredInput: ($) => {
      const next = $.evolve(
        IxInlineValidationState.blurIxValidationModel($.props.value, $.props.check),
      );
      return $.reads.theme.reducedMotion
        ? next
        : next.viewTransition([LayoutAnimation.easeInEaseOut]);
    },
    CheckedValue: ($, { error, filled }) => {
      const patch = IxInlineValidationState.checkedIxValidationPatch($.model, error, filled);
      return patch === null ? $.model : $.evolve(patch);
    },
    WaitedOutDebounce: ($, { error }) => {
      if ($.model.error === error) {
        return $.model;
      }
      const next = $.evolve({ status: 'invalid' as const, error, message: error });
      return $.reads.theme.reducedMotion
        ? next
        : next.viewTransition([LayoutAnimation.easeInEaseOut]);
    },
  },
  parts: (p, model) => {
    const display = IxInlineValidationState.deriveIxValidationDisplay(
      p.props.value,
      p.props.check,
      model,
    );
    return {
      status: display.status,
      focused: model.focused && !p.props.disabled,
      error: display.error,
      message: model.message,
      fieldId: p.id('field'),
      root: p.part('view', (view) =>
        view.onMount(
          IxInlineValidationState.ixInlineValidationEffect({
            touched: model.touched,
            filled: p.props.value.length > 0,
            error: p.props.check,
            debounce: p.props.debounce,
            value: p.props.value,
          }),
        ),
      ),
      input: p.part('input', (input) =>
        input
          .on('input', ({ value }) =>
            IxInlineValidationState.ixInlineValidationMessage.ChangedInput({ value }),
          )
          .on('focus', () => IxInlineValidationState.ixInlineValidationMessage.FocusedInput())
          .on('blur', () => IxInlineValidationState.ixInlineValidationMessage.BlurredInput()),
      ),
    };
  },
});

export function ixInlineValidation<M>(h: ThemedH<M>, options: IxInlineValidationOptions<M>) {
  const {
    key,
    label,
    value,
    onChange,
    validate,
    hint,
    id,
    type = 'text',
    placeholder,
    debounce = 400,
    reserveLines = 1,
    disabled = false,
  } = options;
  const styles = ixInlineValidationStyles(h.reads.theme);

  return IxInlineValidationControl(h, {
    key,
    props: {
      value,
      check: validate(value),
      debounce,
      disabled,
    },
    onEmit: {
      Changed: ({ value: next }) => onChange(next),
    },
    view: (parts) => {
      const invalid = parts.status === 'invalid';
      const valid = parts.status === 'valid';
      let inputTone = styles.inputIdle.view;
      if (invalid) {
        inputTone = styles.inputInvalid.view;
      } else if (parts.focused) {
        inputTone = styles.inputFocused.view;
      }
      let statusIcon = null;
      if (valid) {
        statusIcon = icon(h, {
          icon: IxInlineValidationState.ixValidationCheckIcon,
          size: 14,
          strokeWidth: 2,
          color: h.reads.theme.successFg,
        });
      } else if (invalid) {
        statusIcon = icon(h, {
          icon: IxInlineValidationState.ixValidationAlertIcon,
          size: 14,
          strokeWidth: 2.2,
          color: h.reads.theme.errorFg,
        });
      }
      let messageNode = null;
      if (invalid) {
        messageNode = h.text
          .prop('accessibilityLiveRegion', 'polite')
          .prop('numberOfLines', reserveLines)
          .style(styles.errorText.text)
          .children(parts.error ?? parts.message);
      } else if (hint) {
        messageNode = h.text
          .prop('numberOfLines', reserveLines)
          .style(styles.hintText.text)
          .children(hint);
      }

      return parts.root(h.view.style(styles.root.view)).children(
        h.text.style(styles.label.text).children(label),
        h.view.style(styles.fieldWrap.view).children(
          parts.input(
            h.input
              .value(value)
              .prop('nativeID', id ?? parts.fieldId)
              .prop('placeholder', placeholder)
              .prop('placeholderTextColor', h.reads.theme.fgMuted)
              .prop('editable', !disabled)
              .prop('secureTextEntry', type === 'password')
              .prop('keyboardType', IxFloatingLabelState.floatingLabelKeyboardType(type))
              .prop('accessibilityLabel', label)
              .prop('accessibilityHint', invalid ? (parts.error ?? undefined) : hint)
              .prop('accessibilityState', { disabled })
              .style({
                ...styles.input.view,
                ...styles.input.text,
                ...inputTone,
                ...(disabled ? styles.inputDisabled.view : {}),
              }),
          ),
          h.view
            .prop('accessibilityElementsHidden', true)
            .style(styles.iconSlot.view)
            .children(statusIcon),
        ),
        h.view
          .style({
            ...styles.messageWrap.view,
            minHeight: reserveLines * IxInlineValidationState.ixInlineValidationLineHeight,
          })
          .children(messageNode),
      );
    },
  });
}
