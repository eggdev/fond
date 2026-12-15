import type { IxFloatingLabelOptions } from '@repo/design-system/ui/ix-floating-label-options';
import * as IxFloatingLabelState from '@repo/design-system/ui/ix-floating-label-state';
import { ixFloatingLabel as ixFloatingLabelStyles } from '@repo/design-system/ui/styles/ix-floating-label';
import { ixInputsAWeb } from '@repo/design-system/ui/web/internal/ix-inputs-a.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const IxFloatingLabelControl = Html.component(IxFloatingLabelState.ixFloatingLabelSpec).make({
  init: ($) => ({ text: $.props.defaultValue ?? '', focused: false }),
  update: {
    Typed: ($, { value }) => {
      const next = $.props.value === undefined ? $.evolve({ text: value }) : $;
      return next.emit(IxFloatingLabelState.ixFloatingLabelEvents.Changed({ value }));
    },
    Focused: ($) =>
      $.evolve({ focused: true }).emit(IxFloatingLabelState.ixFloatingLabelEvents.Focused()),
    Blurred: ($) =>
      $.evolve({ focused: false }).emit(IxFloatingLabelState.ixFloatingLabelEvents.Blurred()),
  },
  parts: (p, model) => {
    const state = IxFloatingLabelState.deriveIxFloatingLabelState(p.props, model);
    return {
      ...state,
      fieldId: p.id('field'),
      hintId: p.id('hint'),
      input: p.part('input', (input) =>
        input
          .on('input', ({ value }) => IxFloatingLabelState.ixFloatingLabelMessage.Typed({ value }))
          .on('focus', () => IxFloatingLabelState.ixFloatingLabelMessage.Focused())
          .on('blur', () => IxFloatingLabelState.ixFloatingLabelMessage.Blurred()),
      ),
    };
  },
});

function boxToneStyle(invalid: boolean, focused: boolean) {
  if (invalid) {
    return ixFloatingLabelStyles.boxInvalid;
  }
  return focused ? ixFloatingLabelStyles.boxFocused : ixFloatingLabelStyles.boxIdle;
}

function labelToneStyle(invalid: boolean, raised: boolean) {
  if (invalid) {
    return ixFloatingLabelStyles.labelInvalid;
  }
  return raised ? ixFloatingLabelStyles.labelRaised : ixFloatingLabelStyles.labelResting;
}

export function ixFloatingLabel<M>(h: Html.H<M>, options: IxFloatingLabelOptions<M>) {
  const {
    label,
    hint,
    invalid = false,
    name,
    type = 'text',
    autoComplete,
    inputMode,
    maxLength,
    required = false,
    disabled = false,
    readOnly = false,
    className,
  } = options;

  const baseInputAttrs = {
    name,
    type,
    autocomplete: autoComplete,
    inputmode: inputMode,
    maxlength: maxLength === undefined ? undefined : String(maxLength),
    required: required ? '' : undefined,
    disabled: disabled ? '' : undefined,
    readonly: readOnly ? '' : undefined,
    'aria-required': required ? ('true' as const) : undefined,
    'aria-invalid': invalid ? ('true' as const) : undefined,
  };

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
      const fieldId = options.id ?? parts.fieldId;
      const boxTone = boxToneStyle(invalid, parts.focused);
      const labelTone = labelToneStyle(invalid, parts.raised);

      return h.div.class(stylex.props(ixFloatingLabelStyles.root).className, className).children(
        h.div.class(stylex.props(ixFloatingLabelStyles.fieldWrap).className).children(
          h.div
            .attrs({ 'data-state': parts.raised ? 'raised' : 'resting' })
            .class(
              stylex.props(
                ixFloatingLabelStyles.box,
                boxTone,
                disabled && ixFloatingLabelStyles.disabled,
                ixInputsAWeb.fieldTransition,
              ).className,
            )
            .children(
              parts.input(
                h.input
                  .attrs({
                    ...baseInputAttrs,
                    id: fieldId,
                    'aria-describedby': hint ? parts.hintId : undefined,
                  })
                  .value(parts.text)
                  .class(
                    stylex.props(ixFloatingLabelStyles.input, ixInputsAWeb.inputBase).className,
                  ),
              ),
            ),
          h.label
            .attrs({
              for: fieldId,
              'data-raised': parts.raised ? 'true' : 'false',
            })
            .class(
              stylex.props(
                ixFloatingLabelStyles.label,
                labelTone,
                ixInputsAWeb.floatingLabel,
                parts.raised && ixInputsAWeb.floatingLabelRaised,
              ).className,
            )
            .children(
              label,
              required &&
                h.span
                  .attr('aria-hidden', 'true')
                  .class(stylex.props(ixFloatingLabelStyles.requiredMark).className)
                  .children('*'),
            ),
        ),
        h.div.class(stylex.props(ixFloatingLabelStyles.footer).className).children(
          h.p
            .attr('aria-hidden', 'true')
            .class(
              stylex.props(
                ixFloatingLabelStyles.hint,
                invalid && ixFloatingLabelStyles.hintInvalid,
                ixInputsAWeb.truncate,
              ).className,
            )
            .children(hint ?? ''),
          maxLength !== undefined &&
            h.span
              .attr('aria-hidden', 'true')
              .class(stylex.props(ixFloatingLabelStyles.counter, ixInputsAWeb.tabular).className)
              .children(`${parts.length} / ${maxLength}`),
          hint &&
            h.span
              .id(parts.hintId)
              .class(stylex.props(ixInputsAWeb.srOnly).className)
              .children(hint),
        ),
      );
    },
  });
}
