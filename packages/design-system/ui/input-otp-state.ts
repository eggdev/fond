import type { InputOTPMode, InputOTPOptions } from '@repo/design-system/ui/input-otp-options';
import * as InputOtpSelection from '@repo/design-system/ui/input-otp-selection';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const otpMessage = UiSchema.TaggedEnum({
  /** A value the field already accepted: the web host checks the pattern as the key goes in. */
  Changed: { value: Schema.String },
  /** The text a native input reports: this checks it. */
  Typed: { value: Schema.String },
  Selected: { start: Schema.NullOr(Schema.Number), end: Schema.NullOr(Schema.Number) },
  Focused: { start: Schema.Number, end: Schema.Number },
  Blurred: {},
  Completed: { value: Schema.String },
  /** Web only: whether 40 px fit to the right of the container. */
  BadgeSpace: { space: Schema.Boolean },
  /** Web only: a password manager's badge was found. */
  BadgeFound: { space: Schema.Boolean },
});
export const otpEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
  Completed: { value: Schema.String },
});
export const otpTransformer = Schema.declare(
  (input: unknown): input is (content: string) => string => typeof input === 'function',
);
export const otpSpec = {
  name: 'DesignSystemInputOtp',
  props: Schema.Struct({
    maxLength: Schema.Number,
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    pattern: Schema.optional(Schema.String),
    placeholder: Schema.optional(Schema.String),
    pasteTransformer: Schema.optional(otpTransformer),
    pushPasswordManagerStrategy: Schema.optional(Schema.Literals(['increase-width', 'none'])),
  }),
  model: Schema.Struct({
    value: Schema.String,
    focused: Schema.Boolean,
    start: Schema.NullOr(Schema.Number),
    end: Schema.NullOr(Schema.Number),
    hasBadge: Schema.Boolean,
    hasSpace: Schema.Boolean,
    /** The changes the model has taken: a host that shows a refused edit again waits for it. */
    answered: Schema.Number,
  }),
  message: otpMessage,
  events: otpEvents,
} as const;
type Props = typeof otpSpec.props.Type;
type Model = typeof otpSpec.model.Type;
type Update = Component.Update<Model, typeof otpMessage.Type, typeof otpEvents.Type, Props>;

/** The value the field shows: the controlled one, or the one it keeps. */
export const otpDisplay = (p: Props, m: Model) => p.value ?? m.value;

/** The source of the pattern: a string or a regular expression. */
export const otpPatternSource = (pattern: string | RegExp | undefined) =>
  pattern instanceof RegExp ? pattern.source : pattern;

const modePatterns: globalThis.Record<InputOTPMode, string> = {
  numeric: '^[0-9]+$',
  alphanumeric: '^[0-9a-zA-Z]+$',
};

/** The pattern a field checks: its own, or the one its `mode` names. Neither: any character. */
export const otpPattern = (options: Pick<InputOTPOptions<never, never>, 'pattern' | 'mode'>) =>
  otpPatternSource(options.pattern) ??
  (options.mode === undefined ? undefined : modePatterns[options.mode]);

/** The web `inputmode` a field asks for: its own, or the keyboard its `mode` needs. */
export const otpInputMode = (options: Pick<InputOTPOptions<never, never>, 'inputMode' | 'mode'>) =>
  options.inputMode ?? (options.mode === 'alphanumeric' ? 'text' : 'numeric');

/** The error a field shows when its caller names none: an error always carries its words. */
export const otpDefaultLabels = {
  error: 'That code is not right. Check it and try again.',
  pending: 'Checking the code…',
};

/**
 * The status the field draws: none while a check is `pending`, so a new code
 * under check never wears the red of the one before it.
 */
export const otpStatus = (options: Pick<InputOTPOptions<never, never>, 'status' | 'pending'>) =>
  options.pending === true ? 'idle' : options.status;

/**
 * The note under the slots: the status message, or else the hint. An error
 * without a message of its own shows the `labels.error` default, so the error
 * keeps its icon and words, not only the red border.
 */
export function otpNote(
  options: Pick<
    InputOTPOptions<never, never>,
    'status' | 'errorMessage' | 'successMessage' | 'hint' | 'labels' | 'pending'
  >,
): { readonly tone: 'error' | 'success' | 'hint'; readonly text: string } | undefined {
  if (options.pending === true) {
    return { tone: 'hint', text: options.labels?.pending ?? otpDefaultLabels.pending };
  }
  if (options.status === 'error') {
    return {
      tone: 'error',
      text: options.errorMessage || options.labels?.error || otpDefaultLabels.error,
    };
  }
  if (options.status === 'success' && options.successMessage) {
    return { tone: 'success', text: options.successMessage };
  }
  return options.hint ? { tone: 'hint', text: options.hint } : undefined;
}

/** The slot indexes of each group: `groupEvery` slots each, or one group of all of them. */
export function otpGroups(maxLength: number, groupEvery: number | undefined) {
  const size =
    groupEvery !== undefined && groupEvery > 0 ? Math.floor(groupEvery) : Math.max(1, maxLength);
  return globalThis.Array.from({ length: Math.ceil(maxLength / size) }, (_group, group) =>
    globalThis.Array.from(
      { length: Math.min(size, maxLength - group * size) },
      (_slot, offset) => group * size + offset,
    ),
  );
}

const otp = Component.define(otpSpec);
const typed = ($: Update, raw: string) => {
  const { maxLength, pattern, pasteTransformer } = $.props;
  const current = otpDisplay($.props, $.model);
  const next = InputOtpSelection.otpTyped(raw, current, {
    maxLength,
    pattern,
    transform: pasteTransformer,
  });
  const answered = $.model.answered + 1;
  if (next === undefined || next === current) {
    return $.evolve({ answered });
  }
  const changed = $.evolve({ value: next, answered }).emit(otpEvents.Changed({ value: next }));
  return current.length < maxLength && next.length === maxLength
    ? changed.emit(otpEvents.Completed({ value: next }))
    : changed;
};
const reducer = otp.update({
  Changed: ($, { value }) =>
    $.evolve({ value, answered: $.model.answered + 1 }).emit(otpEvents.Changed({ value })),
  Typed: ($, { value }) => typed($, value),
  Selected: ($, { start, end }) => $.evolve({ start, end }),
  Focused: ($, { start, end }) => $.evolve({ focused: true, start, end }),
  Blurred: ($) => $.evolve({ focused: false }),
  Completed: ($, { value }) => $.emit(otpEvents.Completed({ value })),
  BadgeSpace: ($, { space }) =>
    $.model.hasSpace === space ? $.model : $.evolve({ hasSpace: space }),
  BadgeFound: ($, { space }) => $.evolve({ hasBadge: true, hasSpace: space }),
});
export const otpState = {
  init: otp.init(($) => ({
    value: $.props.defaultValue ?? '',
    focused: false,
    start: null,
    end: null,
    hasBadge: false,
    hasSpace: false,
    answered: 0,
  })),
  update: ($: Update, message: typeof otpMessage.Type) => reducer($, message),
};

/** What `InputOTP` hands its parts: the value, each slot and the range the input selects. */
export function otpView(p: Props, m: Model) {
  const value = otpDisplay(p, m);
  const { maxLength, placeholder } = p;
  const slots = globalThis.Array.from({ length: maxLength }, (_, index) => {
    const { start, end } = m;
    const isActive =
      m.focused &&
      start !== null &&
      end !== null &&
      ((start === end && index === start) || (index >= start && index < end));
    const char = index < value.length ? value.charAt(index) : null;
    const showsPlaceholder = value.length === 0 && placeholder !== undefined;
    const placeholderChar =
      showsPlaceholder && index < placeholder.length ? placeholder.charAt(index) : null;
    return { char, placeholderChar, isActive, hasFakeCaret: isActive && char === null };
  });
  return {
    value,
    slots,
    start: m.start,
    end: m.end,
    /** The input grows by the badge gutter and is clipped back. */
    willPushBadge: p.pushPasswordManagerStrategy !== 'none' && m.hasBadge && m.hasSpace,
    answered: m.answered,
  };
}

export function otpBindings<M, Content>(options: InputOTPOptions<M, Content>) {
  return {
    key: options.key,
    props: {
      maxLength: options.maxLength,
      value: options.value,
      defaultValue: options.defaultValue,
      pattern: otpPattern(options),
      placeholder: options.placeholder,
      pasteTransformer: options.pasteTransformer,
      pushPasswordManagerStrategy: options.pushPasswordManagerStrategy,
    },
    onEmit: {
      Changed: ({ value }: { value: string }) => options.onChange?.(value),
      Completed: ({ value }: { value: string }) => options.onComplete?.(value),
    },
  };
}
