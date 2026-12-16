import { LayoutAnimation } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxFloatingLabelOptions } from '@repo/design-system/ui/ix-floating-label-options';
import * as IxFloatingLabelState from '@repo/design-system/ui/ix-floating-label-state';
import { ixFloatingLabel as ixFloatingLabelStyles } from '@repo/design-system/ui/native/styles/ix-floating-label';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const IxFloatingLabelControl = Native.component({
  ...IxFloatingLabelState.ixFloatingLabelSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => ({ text: $.props.defaultValue ?? '', focused: false }),
  update: {
    Typed: ($, { value }) => {
      const next = $.props.value === undefined ? $.evolve({ text: value }) : $;
      return next.emit(IxFloatingLabelState.ixFloatingLabelEvents.Changed({ value }));
    },
    Focused: ($) => {
      const next = $.evolve({ focused: true }).emit(
        IxFloatingLabelState.ixFloatingLabelEvents.Focused(),
      );
      return $.reads.theme.reducedMotion
        ? next
        : next.viewTransition([LayoutAnimation.easeInEaseOut]);
    },
    Blurred: ($) => {
      const next = $.evolve({ focused: false }).emit(
        IxFloatingLabelState.ixFloatingLabelEvents.Blurred(),
      );
      return $.reads.theme.reducedMotion
        ? next
        : next.viewTransition([LayoutAnimation.easeInEaseOut]);
    },
  },
  parts: (p, model) => {
    const state = IxFloatingLabelState.deriveIxFloatingLabelState(p.props, model);
    return {
      ...state,
      fieldId: p.id('field'),
      input: p.part('input', (input) =>
        input
          .on('input', ({ value }) => IxFloatingLabelState.ixFloatingLabelMessage.Typed({ value }))
          .on('focus', () => IxFloatingLabelState.ixFloatingLabelMessage.Focused())
          .on('blur', () => IxFloatingLabelState.ixFloatingLabelMessage.Blurred()),
      ),
    };
  },
});

export function ixFloatingLabel<M>(h: ThemedH<M>, options: IxFloatingLabelOptions<M>) {
  const {
    label,
    hint,
    invalid = false,
    type = 'text',
    maxLength,
    required = false,
    disabled = false,
    readOnly = false,
  } = options;
  const styles = ixFloatingLabelStyles(h.reads.theme);

  return IxFloatingLabelControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      disabled,
    },
    onEmit: {
      Changed: ({ value }) => options.onChange?.(value),
      Focused: () => options.onFocus?.(),
      Blurred: () => options.onBlur?.(),
    },
    view: (parts) => {
      let boxTone = styles.boxIdle.view;
      if (invalid) {
        boxTone = styles.boxInvalid.view;
      } else if (parts.focused) {
        boxTone = styles.boxFocused.view;
      }
      let labelColor = styles.labelResting.text;
      if (invalid) {
        labelColor = styles.labelInvalid.text;
      } else if (parts.raised) {
        labelColor = styles.labelRaised.text;
      }
      const labelPosition = parts.raised
        ? { top: 0, left: 0 }
        : { top: styles.label.view.top, left: styles.label.view.left };

      return h.view.style(styles.root.view).children(
        h.view.style(styles.fieldWrap.view).children(
          h.view
            .style({
              ...styles.box.view,
              ...boxTone,
              ...(disabled ? styles.disabled.view : {}),
            })
            .children(
              parts.input(
                h.input
                  .value(parts.text)
                  .prop('nativeID', options.id ?? parts.fieldId)
                  .prop('editable', !disabled && !readOnly)
                  .prop('maxLength', maxLength)
                  .prop('secureTextEntry', type === 'password')
                  .prop('keyboardType', IxFloatingLabelState.floatingLabelKeyboardType(type))
                  .prop('accessibilityLabel', label)
                  .prop('accessibilityHint', hint)
                  .prop('accessibilityState', { disabled })
                  .style({ ...styles.input.view, ...styles.input.text }),
              ),
            ),
          h.text
            .prop('pointerEvents', 'none')
            .prop('accessibilityElementsHidden', true)
            .style({
              ...styles.label.view,
              ...styles.label.text,
              ...labelColor,
              ...labelPosition,
            })
            .children(required ? `${label} *` : label),
        ),
        h.view.style(styles.footer.view).children(
          h.text
            .prop('numberOfLines', 1)
            .style({
              ...styles.hint.view,
              ...styles.hint.text,
              ...(invalid ? styles.hintInvalid.text : {}),
            })
            .children(hint ?? ''),
          maxLength !== undefined &&
            h.text
              .style({ ...styles.counter.view, ...styles.counter.text })
              .children(`${parts.length} / ${maxLength}`),
        ),
      );
    },
  });
}
