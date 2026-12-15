import type { IxOtpInputOptions } from '@repo/design-system/ui/ix-otp-input-options';
import * as IxOtpInputState from '@repo/design-system/ui/ix-otp-input-state';
import { ixOtpInput as ixOtpInputStyles } from '@repo/design-system/ui/styles/ix-otp-input';
import { ixInputsBWeb } from '@repo/design-system/ui/web/internal/ix-inputs-b.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

const otpFocus = Mount.make(
  'IxOtpFocus',
  {
    args: {
      focused: Schema.Number,
      focusSeq: Schema.Number,
      clearToken: Schema.Number,
      focusToken: Schema.Number,
      error: Schema.Boolean,
      focusOnError: Schema.Boolean,
      autoFocus: Schema.Boolean,
      disabled: Schema.Boolean,
    },
  },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      const focusAt = (index: number) => {
        const inputs = [...node.querySelectorAll<HTMLInputElement>('input[data-otp-cell]')];
        const target = inputs[Math.max(0, Math.min(inputs.length - 1, index))];
        if (target && !target.disabled) {
          target.focus();
          target.select();
        }
      };

      let prev = args;
      if ((args.autoFocus || (args.error && args.focusOnError)) && !args.disabled) {
        focusAt(0);
      }

      yield* Effect.forkScoped(
        Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            if (!next.disabled) {
              if (next.clearToken !== prev.clearToken || next.focusToken !== prev.focusToken) {
                focusAt(0);
              } else if (next.error && !prev.error && next.focusOnError) {
                focusAt(0);
              } else if (next.focusSeq !== prev.focusSeq && next.focused >= 0) {
                focusAt(next.focused);
              }
            }
            prev = next;
          }),
        ),
      );
      return yield* Effect.never;
    }).pipe(Effect.scoped),
);

const handledKeys = new Set(['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);

const Control = Html.component(IxOtpInputState.ixOtpSpec).make({
  ...IxOtpInputState.ixOtpState,
  view: (h, model) => {
    const {
      length,
      mode,
      status,
      label,
      groupEvery,
      disabled,
      autoFocus,
      focusOnError,
      clearToken,
      focusToken,
      fill,
      className,
    } = h.props;
    const chars = IxOtpInputState.ixOtpEffectiveChars(h.props, model);
    const error = status === 'error';
    const success = status === 'success';
    const hasStatus = IxOtpInputState.ixOtpHasStatus(h.props);
    const statusText = IxOtpInputState.ixOtpStatusMessage(h.props);
    const statusId = h.id('ix-otp-status');

    return h.div
      .class(
        stylex.props(ixOtpInputStyles.root, fill && ixOtpInputStyles.rootFill).className,
        className,
      )
      .children(
        h.div
          .key('group')
          .attrs({ role: 'group', 'aria-label': label })
          .class(
            stylex.props(
              ixOtpInputStyles.group,
              fill && ixOtpInputStyles.groupFill,
              error && ixInputsBWeb.otpGroupShake,
            ).className,
          )
          .onMount(
            otpFocus({
              focused: model.focused,
              focusSeq: model.focusSeq,
              clearToken,
              focusToken,
              error,
              focusOnError,
              autoFocus,
              disabled,
            }),
          )
          .children(
            globalThis.Array.from({ length }, (_, index) => {
              const char = chars[index] ?? '';
              const active = model.focused === index;
              const hasGap = groupEvery > 0 && index > 0 && index % groupEvery === 0;
              const showCaret = active && !char && !disabled;

              return h.div
                .key(`cell-${index}`)
                .class(
                  stylex.props(
                    ixOtpInputStyles.cell,
                    fill && ixOtpInputStyles.cellFill,
                    hasGap && ixOtpInputStyles.cellGap,
                    char.length > 0 && ixOtpInputStyles.cellFilled,
                    active && ixOtpInputStyles.cellActive,
                    error && ixOtpInputStyles.cellError,
                    success && ixOtpInputStyles.cellSuccess,
                    disabled && ixOtpInputStyles.cellDisabled,
                    ixInputsBWeb.otpCell,
                  ).className,
                )
                .children(
                  h.input
                    .key('input')
                    .value(char)
                    .disabled(disabled)
                    .attrs({
                      'data-otp-cell': String(index),
                      type: 'text',
                      inputmode: mode === 'numeric' ? 'numeric' : 'text',
                      autocomplete: index === 0 ? 'one-time-code' : 'off',
                      autocorrect: 'off',
                      autocapitalize: 'off',
                      spellcheck: 'false',
                      'aria-label': `${label}, character ${index + 1} of ${length}`,
                      'aria-invalid': error ? 'true' : undefined,
                      'aria-describedby': hasStatus ? statusId : undefined,
                    })
                    .class(stylex.props(ixInputsBWeb.otpCellInput).className)
                    .on('input', ({ value }) =>
                      IxOtpInputState.ixOtpMessage.InputCell({ index, raw: value }),
                    )
                    .on(
                      'keydown',
                      ({ key }) =>
                        handledKeys.has(key)
                          ? IxOtpInputState.ixOtpMessage.KeyCell({ index, key })
                          : undefined,
                      { preventDefault: true },
                    )
                    .on(
                      'paste',
                      ({ text }) => IxOtpInputState.ixOtpMessage.PastedCell({ index, text }),
                      {
                        preventDefault: true,
                      },
                    )
                    .on('focus', IxOtpInputState.ixOtpMessage.Focused({ index }))
                    .on('blur', IxOtpInputState.ixOtpMessage.Blurred()),
                  h.span
                    .key('overlay')
                    .attr('aria-hidden', 'true')
                    .class(stylex.props(ixInputsBWeb.otpOverlay).className)
                    .children(
                      char &&
                        h.span
                          .class(
                            stylex.props(ixOtpInputStyles.glyph, ixInputsBWeb.tabular).className,
                          )
                          .children(char),
                      showCaret &&
                        h.span.class(
                          stylex.props(ixOtpInputStyles.caret, ixInputsBWeb.otpCaret).className,
                        ),
                    ),
                );
            }),
          ),
        hasStatus &&
          h.p
            .key('status')
            .id(statusId)
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(
              stylex.props(
                ixOtpInputStyles.status,
                error && ixOtpInputStyles.statusError,
                success && ixOtpInputStyles.statusSuccess,
              ).className,
            )
            .children(statusText),
      );
  },
});

export function ixOtpInput<M>(h: Html.H<M>, options: IxOtpInputOptions<M> = {}) {
  return Control(h, IxOtpInputState.ixOtpBindings(options));
}
