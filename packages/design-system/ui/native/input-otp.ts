import * as Native from '@effect/ui-native/Native';
import type { NativeNode } from '@effect/ui-native/NativeHost';
import type {
  InputOTPContext,
  InputOTPGroupOptions,
  InputOTPOptions,
  InputOTPSlotOptions,
} from '@repo/design-system/ui/input-otp-options';
import * as InputOtpSelection from '@repo/design-system/ui/input-otp-selection';
import * as InputOtpState from '@repo/design-system/ui/input-otp-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { label } from '@repo/design-system/ui/native/label';
import { field } from '@repo/design-system/ui/native/styles/field';
import { inputOtp } from '@repo/design-system/ui/native/styles/input-otp';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import { CircleAlert, CircleCheck, Dot } from 'lucide';

const emptySlot = { char: null, placeholderChar: null, isActive: false, hasFakeCaret: false };

type Keyboard = 'number-pad' | 'decimal-pad' | 'phone-pad' | 'email-address' | 'url' | 'default';
/** The keyboard for a web `inputmode`: the number pad unless the field asks for another. */
const keyboards: ReadonlyMap<string, Keyboard> = new Map([
  ['decimal', 'decimal-pad'],
  ['tel', 'phone-pad'],
  ['email', 'email-address'],
  ['url', 'url'],
  ['text', 'default'],
]);

/** Focuses the hidden input each time `error` turns on while `focusOnError` holds. */
const focusOnError = Mount.make(
  'DesignSystemInputOtpFocus',
  { args: { error: Schema.Boolean, focusOnError: Schema.Boolean } },
  (node: NativeNode, args, changes) =>
    Effect.gen(function* () {
      let before = args.error;
      yield* Stream.runForEach(changes, (next) =>
        Effect.gen(function* () {
          const turned = next.error && !before;
          before = next.error;
          if (turned && next.focusOnError) {
            yield* Effect.yieldNow;
            yield* Native.Host.useSync((host) => host.focus(node));
          }
        }),
      );
      return Component.noop;
    }),
);

/**
 * Native has no selection to read, so the active slot follows the text: the
 * slot after the last character, or the last slot once the code is full. That
 * is the range the web host's focus rule selects.
 */
const Control = Native.component({ ...InputOtpState.otpSpec, reads: Theme.nativeThemeReads }).make({
  ...InputOtpState.otpState,
  parts: (p, model) => {
    const { maxLength } = p.props;
    const range = InputOtpSelection.otpFocusRange(
      InputOtpState.otpDisplay(p.props, model),
      maxLength,
    );
    return {
      ...InputOtpState.otpView(p.props, { ...model, ...range }),
      input: p.part('input', (input) =>
        input
          .on('input', ({ value }) => InputOtpState.otpMessage.Typed({ value }))
          .on('focus', () => InputOtpState.otpMessage.Focused(range))
          .on('blur', () => InputOtpState.otpMessage.Blurred()),
      ),
    };
  },
});

type Content<M, R> = Native.NoTextInput<M, R>;

export function inputOTPGroup<M>(h: ThemedH<M>, options: InputOTPGroupOptions = {}) {
  const styles = inputOtp(h.reads.theme);
  return h.view.style({
    ...styles.group.view,
    ...(options.fill === true && styles.fillGroup.view),
  });
}

export function inputOTPSlot<M>(
  h: ThemedH<M>,
  otp: InputOTPContext,
  index: number,
  _options: InputOTPSlotOptions = {},
) {
  const styles = inputOtp(h.reads.theme);
  const { char, hasFakeCaret, isActive } = otp.slots[index] ?? emptySlot;
  return h.view
    .prop('pointerEvents', 'none')
    .prop('importantForAccessibility', 'no-hide-descendants')
    .prop('accessibilityElementsHidden', true)
    .style({
      ...styles.slot.view,
      ...(otp.fill === true && styles.fillSlot.view),
      ...(isActive && styles.active.view),
      ...(isActive && styles.activeNative.view),
      ...(otp.status === 'error' && styles.error.view),
      ...(otp.status === 'success' && styles.success.view),
    })
    .children(
      h.text.style(styles.slot.text).children(char ?? ''),
      hasFakeCaret && h.view.style(styles.caretBox.view).children(h.view.style(styles.caret.view)),
    );
}

export function inputOTPSeparator<M>(h: ThemedH<M>) {
  const styles = inputOtp(h.reads.theme);
  return h.view
    .prop('role', 'separator')
    .style(styles.separator.view)
    .children(icon(h, { icon: Dot, size: 16, color: h.reads.theme.fgMuted }));
}

/** The slots of a field with no `view`: `groupEvery` slots a group, with a separator between. */
function defaultSlots<M>(h: ThemedH<M>, otp: InputOTPContext, maxLength: number, every?: number) {
  return InputOtpState.otpGroups(maxLength, every).flatMap((indexes, group) => [
    ...(group > 0 ? [inputOTPSeparator(h)] : []),
    inputOTPGroup(h, { fill: otp.fill }).children(
      indexes.map((index) => inputOTPSlot(h, otp, index)),
    ),
  ]);
}

/**
 * One-time code field: a digit box per slot over one hidden text input. The
 * input fills the box area and takes the touch, so a tap anywhere opens the
 * keyboard; it draws nothing and its text shows in the slots. An optional
 * label sits above and a note (the hint or the status message) below.
 */
export function inputOTP<M, R = never>(h: ThemedH<M>, options: InputOTPOptions<M, Content<M, R>>) {
  const styles = inputOtp(h.reads.theme);
  const fieldStyles = field(h.reads.theme);
  const { theme } = h.reads;
  const disabled = options.disabled === true;
  const { attrs = {} } = options;
  const note = InputOtpState.otpNote(options);
  const status = InputOtpState.otpStatus(options);
  const error = status === 'error';
  const inputId = attrs['id'] ?? h.id('otp', options.key);
  const name = options.label ?? attrs['aria-label'] ?? attrs['placeholder'] ?? 'Code';
  return Control(h, {
    ...InputOtpState.otpBindings(options),
    view: (p) => {
      const otp: InputOTPContext = { slots: p.slots, status, fill: options.fill };
      const control = h.view
        .style({
          ...styles.container.view,
          ...(options.fill === true && styles.fill.view),
          ...(disabled && styles.disabled.view),
        })
        .children(
          options.view === undefined
            ? defaultSlots(h, otp, options.maxLength, options.groupEvery)
            : options.view(otp),
          p
            .input(h.input)
            .value(p.value)
            .prop('editable', !disabled && options.pending !== true)
            .prop('maxLength', options.maxLength)
            .prop(
              'keyboardType',
              keyboards.get(InputOtpState.otpInputMode(options)) ?? 'number-pad',
            )
            .prop('autoFocus', options.autoFocus === true)
            .prop(
              'textContentType',
              (attrs['autocomplete'] ?? 'one-time-code') === 'one-time-code'
                ? 'oneTimeCode'
                : 'none',
            )
            .prop('selectionColor', 'transparent')
            .prop('autoCorrect', false)
            .prop('autoCapitalize', 'none')
            .prop('nativeID', inputId)
            .prop('testID', attrs['data-testid'])
            .prop('accessibilityLabel', name)
            .prop('accessibilityHint', note?.text ?? attrs['aria-description'])
            .prop('accessibilityState', { disabled, busy: options.pending === true })
            .onMount(focusOnError({ error, focusOnError: options.focusOnError !== false }))
            .style({ ...styles.field.view, ...styles.field.text }),
        );
      if (options.label === undefined && note === undefined) {
        return control;
      }
      const noteColors = {
        error: fieldStyles.error.text,
        success: styles.successNote.text,
        hint: {},
      };
      return h.view.style(styles.root.view).children(
        options.label !== undefined &&
          label(h, { htmlFor: inputId, disabled })
            .prop('accessibilityElementsHidden', true)
            .prop('importantForAccessibility', 'no')
            .style(error ? fieldStyles.error.text : {})
            .children(options.label),
        control,
        note !== undefined &&
          h.view.style(fieldStyles.errorRow.view).children(
            note.tone !== 'hint' &&
              icon(h, {
                icon: note.tone === 'error' ? CircleAlert : CircleCheck,
                size: 12,
                color: note.tone === 'error' ? theme.errorFg : theme.successFg,
              }),
            h.text
              .prop('accessibilityLiveRegion', note.tone === 'hint' ? 'none' : 'polite')
              .style({ ...fieldStyles.note.text, ...noteColors[note.tone] })
              .children(note.text),
          ),
      );
    },
  });
}
