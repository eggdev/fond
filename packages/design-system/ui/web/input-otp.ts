import type {
  InputOTPContext,
  InputOTPGroupOptions,
  InputOTPOptions,
  InputOTPSlotOptions,
} from '@repo/design-system/ui/input-otp-options';
import * as InputOtpState from '@repo/design-system/ui/input-otp-state';
import { field } from '@repo/design-system/ui/styles/field';
import { inputOtp } from '@repo/design-system/ui/styles/input-otp';
import { icon } from '@repo/design-system/ui/web/icon';
import { OtpInput } from '@repo/design-system/ui/web/internal/input-otp-input';
import { inputOtpWeb } from '@repo/design-system/ui/web/internal/input-otp.stylex';
import { label as uiLabel } from '@repo/design-system/ui/web/label';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { CircleAlert, CircleCheck, Dot } from 'lucide';

/** The `input-otp` library's own `<noscript>` style: without script the input shows its digits as a plain field. */
const noScriptFallback = `
[data-input-otp] {
  --nojs-bg: white !important;
  --nojs-fg: black !important;

  background-color: var(--nojs-bg) !important;
  color: var(--nojs-fg) !important;
  caret-color: var(--nojs-fg) !important;
  letter-spacing: .25em !important;
  text-align: center !important;
  border: 1px solid var(--nojs-fg) !important;
  border-radius: 4px !important;
  width: 100% !important;
}
@media (prefers-color-scheme: dark) {
  [data-input-otp] {
    --nojs-bg: black !important;
    --nojs-fg: white !important;
  }
}`;
const emptySlot = { char: null, placeholderChar: null, isActive: false, hasFakeCaret: false };

const Control = Html.component(InputOtpState.otpSpec).make({
  ...InputOtpState.otpState,
  parts: (p, model) => ({
    ...InputOtpState.otpView(p.props, model),
    input: p.part('input', (b, args: Parameters<typeof OtpInput>[0]) => b.onMount(OtpInput(args))),
  }),
});

type Content<M, R> = View.Content<M, R> | ReadonlyArray<View.Content<M, R>>;

export function inputOTPGroup<M>(h: Html.H<M>, options: InputOTPGroupOptions = {}) {
  return h.div.class(
    stylex.props(inputOtp.group, options.fill === true && inputOtp.fillGroup).className,
    options.className,
  );
}

export function inputOTPSlot<M>(
  h: Html.H<M>,
  otp: InputOTPContext,
  index: number,
  options: InputOTPSlotOptions = {},
) {
  const { char, hasFakeCaret, isActive } = otp.slots[index] ?? emptySlot;
  return h.div
    .class(
      stylex.props(
        inputOtp.slot,
        otp.fill === true && inputOtp.fillSlot,
        isActive && inputOtp.active,
        otp.status === 'error' && inputOtp.error,
        otp.status === 'success' && inputOtp.success,
      ).className,
      options.className,
    )
    .children(
      char ?? '',
      hasFakeCaret &&
        h.div
          .class(stylex.props(inputOtp.caretBox).className)
          .children(h.div.class(stylex.props(inputOtp.caret, inputOtpWeb.caret).className)),
    );
}

export function inputOTPSeparator<M>(h: Html.H<M>) {
  return h.div
    .attr('role', 'separator')
    .class(stylex.props(inputOtp.separator).className)
    .children(icon(h, { icon: Dot, size: 16 }));
}

/** The slots of a field with no `view`: `groupEvery` slots a group, with a separator between. */
function defaultSlots<M>(h: Html.H<M>, otp: InputOTPContext, maxLength: number, every?: number) {
  return InputOtpState.otpGroups(maxLength, every).flatMap((indexes, group) => [
    ...(group > 0 ? [inputOTPSeparator(h)] : []),
    inputOTPGroup(h, { fill: otp.fill }).children(
      indexes.map((index) => inputOTPSlot(h, otp, index)),
    ),
  ]);
}

type Note = NonNullable<ReturnType<typeof InputOtpState.otpNote>>;
const noteRoles = { error: 'alert', success: 'status', hint: undefined } as const;
const noteIcons = { error: CircleAlert, success: CircleCheck } as const;

/** The label above the field and the note under it, around the field's own element. */
function framed<M, R>(
  h: Html.H<M>,
  control: View.Content<M, R>,
  frame: {
    readonly label: string | undefined;
    readonly note: Note | undefined;
    readonly inputId: string;
    readonly error: boolean;
    readonly disabled: boolean;
  },
) {
  const { label, note, inputId } = frame;
  return h.div.class(stylex.props(inputOtp.root).className).children(
    label !== undefined &&
      uiLabel(h, { htmlFor: inputId, disabled: frame.disabled })
        .id(`${inputId}-label`)
        .class(stylex.props(frame.error && field.error).className)
        .children(label),
    control,
    note !== undefined &&
      h.p
        .id(`${inputId}-note`)
        .attr('role', noteRoles[note.tone])
        .class(
          stylex.props(
            field.note,
            note.tone !== 'hint' && field.errorRow,
            note.tone === 'error' && field.error,
            note.tone === 'success' && inputOtp.successNote,
          ).className,
        )
        .children(
          note.tone !== 'hint' && icon(h, { icon: noteIcons[note.tone], size: 12 }),
          note.text,
        ),
  );
}

/**
 * One-time code field: a digit box per slot over one hidden input, with an
 * optional visible label and a note under the slots for the hint or the
 * status message.
 *
 * ```ts
 * InputOTP(h, {
 *   maxLength: 6,
 *   label: 'Six-digit code',
 *   groupEvery: 3,
 *   status: model.error === null ? 'idle' : 'error',
 *   errorMessage: model.error ?? undefined,
 *   onComplete: (code) => Message.SubmittedCode({ code }),
 * });
 * ```
 *
 * A custom `view` places the slots itself:
 *
 * ```ts
 * InputOTP(h, {
 *   maxLength: 6,
 *   view: (otp) => [
 *     InputOTPGroup(h).children(InputOTPSlot(h, otp, 0), InputOTPSlot(h, otp, 1), InputOTPSlot(h, otp, 2)),
 *     InputOTPSeparator(h),
 *     InputOTPGroup(h).children(InputOTPSlot(h, otp, 3), InputOTPSlot(h, otp, 4), InputOTPSlot(h, otp, 5)),
 *   ],
 * });
 * ```
 */
export function inputOTP<M, R = never>(h: Html.H<M>, options: InputOTPOptions<M, Content<M, R>>) {
  const bindings = InputOtpState.otpBindings(options);
  const { pattern } = bindings.props;
  const { autocomplete = 'one-time-code', ...attrs } = options.attrs ?? {};
  const note = InputOtpState.otpNote(options);
  const status = InputOtpState.otpStatus(options);
  const error = status === 'error';
  const inputId = attrs['id'] ?? h.id('otp', options.key);
  const disabled = options.disabled === true;
  const pending = options.pending === true;
  const slots = (otp: InputOTPContext) =>
    options.view === undefined
      ? defaultSlots(h, otp, options.maxLength, options.groupEvery)
      : options.view(otp);
  const fallback =
    options.noScriptCSSFallback === undefined ? noScriptFallback : options.noScriptCSSFallback;
  return Control(h, {
    ...bindings,
    view: (p) => {
      const otp: InputOTPContext = { slots: p.slots, status, fill: options.fill };
      const input = p
        .input(h.input, {
          value: p.value,
          maxLength: options.maxLength,
          answered: p.answered,
          pattern,
          pasteTransformer: options.pasteTransformer,
          pushPasswordManagerStrategy: options.pushPasswordManagerStrategy,
          autoFocus: options.autoFocus === true,
          error,
          focusOnError: options.focusOnError !== false,
        })
        .attrs({
          id: inputId,
          'aria-labelledby': options.label === undefined ? undefined : `${inputId}-label`,
          'aria-describedby': note === undefined ? undefined : `${inputId}-note`,
          'aria-invalid': error ? 'true' : undefined,
          'aria-busy': pending ? 'true' : undefined,
          readonly: pending ? '' : undefined,
          autocomplete,
          'data-input-otp': 'true',
          'data-input-otp-placeholder-shown': p.value.length === 0 ? 'true' : undefined,
          'data-input-otp-mss': p.start === null ? undefined : String(p.start),
          'data-input-otp-mse': p.end === null ? undefined : String(p.end),
          inputmode: InputOtpState.otpInputMode(options),
          pattern,
          'aria-placeholder': options.placeholder,
          maxlength: String(options.maxLength),
          spellcheck: 'false',
        })
        .attrs(attrs)
        .disabled(disabled)
        .class(
          stylex.props(
            inputOtpWeb.input,
            p.willPushBadge && inputOtpWeb.pushed,
            inputOtpWeb[options.textAlign ?? 'left'],
          ).className,
          options.className,
        );
      const container = h.div
        .class(
          stylex.props(
            inputOtp.container,
            inputOtpWeb.container,
            disabled && inputOtp.disabled,
            disabled && inputOtpWeb.containerLocked,
            options.fill === true && inputOtp.fill,
          ).className,
          options.containerClassName,
        )
        .attrs({ 'data-input-otp-container': 'true', translate: 'no' })
        .children(
          slots(otp),
          h.div.class(stylex.props(inputOtpWeb.field).className).children(input),
        );
      // A view returns one element, so the `<noscript>` style and the container sit in a
      // wrapper that draws no box. The style stays text: only a browser without script parses it.
      const control =
        fallback === null
          ? container
          : h.div
              .class(stylex.props(inputOtpWeb.contents).className)
              .children(h.el('noscript', `<style>${fallback}</style>`), container);
      return options.label === undefined && note === undefined
        ? control
        : framed(h, control, { label: options.label, note, inputId, error, disabled });
    },
  });
}
