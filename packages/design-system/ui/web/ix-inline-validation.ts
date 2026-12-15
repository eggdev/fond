import type { IxInlineValidationOptions } from '@repo/design-system/ui/ix-inline-validation-options';
import * as IxInlineValidationState from '@repo/design-system/ui/ix-inline-validation-state';
import { ixInlineValidation as ixInlineValidationStyles } from '@repo/design-system/ui/styles/ix-inline-validation';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixInputsAWeb } from '@repo/design-system/ui/web/internal/ix-inputs-a.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const IxInlineValidationControl = Html.component(
  IxInlineValidationState.ixInlineValidationSpec,
).make({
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
    BlurredInput: ($) =>
      $.evolve(IxInlineValidationState.blurIxValidationModel($.props.value, $.props.check)),
    CheckedValue: ($, { error, filled }) => {
      const patch = IxInlineValidationState.checkedIxValidationPatch($.model, error, filled);
      return patch === null ? $.model : $.evolve(patch);
    },
    WaitedOutDebounce: ($, { error }) =>
      $.model.error === error
        ? $.model
        : $.evolve({ status: 'invalid' as const, error, message: error }),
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
      hintId: p.id('hint'),
      errorId: p.id('error'),
      root: p.part('div', (div) =>
        div.onMount(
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

export function ixInlineValidation<M>(h: Html.H<M>, options: IxInlineValidationOptions<M>) {
  const {
    key,
    label,
    value,
    onChange,
    validate,
    hint,
    id,
    name,
    type = 'text',
    placeholder,
    autoComplete,
    inputMode,
    debounce = 400,
    reserveLines = 1,
    disabled = false,
    required = false,
    className,
  } = options;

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
      const fieldId = id ?? parts.fieldId;
      const invalid = parts.status === 'invalid';
      const valid = parts.status === 'valid';
      const described = [hint ? parts.hintId : null, invalid ? parts.errorId : null]
        .filter((entry): entry is string => entry !== null)
        .join(' ');
      let inputTone = ixInlineValidationStyles.inputIdle;
      if (invalid) {
        inputTone = ixInlineValidationStyles.inputInvalid;
      } else if (parts.focused) {
        inputTone = ixInlineValidationStyles.inputFocused;
      }

      return parts
        .root(
          h.div
            .attr('data-status', parts.status)
            .class(stylex.props(ixInlineValidationStyles.root).className, className),
        )
        .children(
          h.label
            .attr('for', fieldId)
            .class(stylex.props(ixInlineValidationStyles.label).className)
            .children(label),
          h.div.class(stylex.props(ixInlineValidationStyles.fieldWrap).className).children(
            parts.input(
              h.input
                .attrs({
                  id: fieldId,
                  type,
                  name,
                  placeholder,
                  autocomplete: autoComplete,
                  inputmode: inputMode,
                  disabled: disabled ? '' : undefined,
                  required: required ? '' : undefined,
                  'aria-required': required ? 'true' : undefined,
                  'aria-describedby': described || undefined,
                  'aria-invalid': `${invalid}`,
                })
                .value(value)
                .class(
                  stylex.props(
                    ixInlineValidationStyles.input,
                    inputTone,
                    disabled && ixInlineValidationStyles.inputDisabled,
                    ixInputsAWeb.inputBase,
                    ixInputsAWeb.fieldTransition,
                  ).className,
                ),
            ),
            h.span
              .attr('aria-hidden', 'true')
              .class(
                stylex.props(ixInlineValidationStyles.iconSlot, ixInputsAWeb.iconStack).className,
              )
              .children(
                h.span
                  .key('valid')
                  .class(
                    stylex.props(
                      ixInlineValidationStyles.iconValid,
                      ixInputsAWeb.iconCell,
                      valid && ixInputsAWeb.iconCellVisible,
                    ).className,
                  )
                  .children(
                    icon(h, {
                      icon: IxInlineValidationState.ixValidationCheckIcon,
                      size: 14,
                      strokeWidth: 2,
                    }),
                  ),
                h.span
                  .key('invalid')
                  .class(
                    stylex.props(
                      ixInlineValidationStyles.iconInvalid,
                      ixInputsAWeb.iconCell,
                      invalid && ixInputsAWeb.iconCellVisible,
                    ).className,
                  )
                  .children(
                    icon(h, {
                      icon: IxInlineValidationState.ixValidationAlertIcon,
                      size: 14,
                      strokeWidth: 2.2,
                    }),
                  ),
              ),
          ),
          h.div
            .class(
              stylex.props(ixInlineValidationStyles.messageWrap, ixInputsAWeb.messageGrid)
                .className,
            )
            .style({
              minHeight: `${reserveLines * IxInlineValidationState.ixInlineValidationLineHeight}px`,
            })
            .children(
              hint &&
                h.p
                  .key('hint')
                  .attr('aria-hidden', 'true')
                  .class(
                    stylex.props(
                      ixInlineValidationStyles.hintText,
                      ixInputsAWeb.messageLayer,
                      invalid ? ixInputsAWeb.hintHidden : ixInputsAWeb.hintVisible,
                    ).className,
                  )
                  .children(hint),
              h.p
                .key('error')
                .attr('aria-hidden', 'true')
                .class(
                  stylex.props(
                    ixInlineValidationStyles.errorText,
                    ixInputsAWeb.messageLayer,
                    invalid ? ixInputsAWeb.errorVisible : ixInputsAWeb.errorHidden,
                  ).className,
                )
                .children(parts.error ?? parts.message),
              hint &&
                h.span
                  .id(parts.hintId)
                  .class(stylex.props(ixInputsAWeb.srOnly).className)
                  .children(hint),
              h.span
                .attrs({
                  id: parts.errorId,
                  role: 'status',
                  'aria-live': 'polite',
                  'aria-atomic': 'true',
                })
                .class(stylex.props(ixInputsAWeb.srOnly).className)
                .children(parts.error ?? ''),
            ),
        );
    },
  });
}
