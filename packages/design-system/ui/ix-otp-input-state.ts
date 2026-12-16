import type {
  IxOtpInputOptions,
  IxOtpMode,
  IxOtpStatus,
} from '@repo/design-system/ui/ix-otp-input-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const allowPatterns: globalThis.Record<IxOtpMode, RegExp> = {
  numeric: /^[0-9]$/u,
  alphanumeric: /^[0-9a-zA-Z]$/u,
};

export const ixOtpModeSchema = Schema.Literals(['numeric', 'alphanumeric']);
export const ixOtpStatusSchema = Schema.Literals(['idle', 'error', 'success']);

export function ixOtpKeep(mode: IxOtpMode, text: string) {
  return text
    .split('')
    .filter((char) => allowPatterns[mode].test(char))
    .join('');
}

export function ixOtpSeed(mode: IxOtpMode, length: number, defaultValue: string): string[] {
  const seed = defaultValue
    .split('')
    .filter((char) => allowPatterns[mode].test(char))
    .slice(0, length);
  return globalThis.Array.from({ length }, (_, i) => seed[i] ?? '');
}

export function ixOtpComplete(chars: ReadonlyArray<string>) {
  return chars.length > 0 && chars.every((char) => char !== '');
}

export const ixOtpMessage = UiSchema.TaggedEnum({
  InputCell: { index: Schema.Number, raw: Schema.String },
  KeyCell: { index: Schema.Number, key: Schema.String },
  PastedCell: { index: Schema.Number, text: Schema.String },
  ReplacedAll: { text: Schema.String },
  Focused: { index: Schema.Number },
  Blurred: {},
});

export const ixOtpEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
  Completed: { value: Schema.String },
});

export const ixOtpSpec = {
  name: 'IxOtpInput',
  props: Schema.Struct({
    length: Schema.Number,
    mode: ixOtpModeSchema,
    defaultValue: Schema.String,
    status: ixOtpStatusSchema,
    errorMessage: Schema.String,
    successMessage: Schema.String,
    hint: Schema.String,
    label: Schema.String,
    groupEvery: Schema.Number,
    disabled: Schema.Boolean,
    autoFocus: Schema.Boolean,
    focusOnError: Schema.Boolean,
    clearToken: Schema.Number,
    focusToken: Schema.Number,
    fill: Schema.Boolean,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    chars: Schema.Array(Schema.String),
    focused: Schema.Number,
    clearToken: Schema.Number,
    focusSeq: Schema.Number,
  }),
  message: ixOtpMessage,
  events: ixOtpEvents,
} as const;

export type IxOtpProps = typeof ixOtpSpec.props.Type;
export type IxOtpModel = typeof ixOtpSpec.model.Type;

export function ixOtpEffectiveChars(props: IxOtpProps, model: IxOtpModel): string[] {
  const base = props.clearToken === model.clearToken ? model.chars : [];
  return globalThis.Array.from({ length: props.length }, (_, i) => base[i] ?? '');
}

export function ixOtpStatusMessage(props: IxOtpProps): string {
  if (props.status === 'error') {
    return props.errorMessage;
  }
  if (props.status === 'success') {
    return props.successMessage;
  }
  return props.hint;
}

export function ixOtpHasStatus(props: IxOtpProps): boolean {
  return props.hint.length > 0 || props.errorMessage.length > 0 || props.successMessage.length > 0;
}

const clampIndex = (length: number, index: number) => Math.max(0, Math.min(length - 1, index));

const fillFrom = (
  chars: ReadonlyArray<string>,
  mode: IxOtpMode,
  length: number,
  startIndex: number,
  text: string,
) => {
  const incoming = ixOtpKeep(mode, text);
  if (incoming.length === 0) {
    return null;
  }
  const next = [...chars];
  let cursor = startIndex;
  for (const char of incoming) {
    if (cursor >= length) {
      break;
    }
    next[cursor] = char;
    cursor += 1;
  }
  return { next, focusIndex: clampIndex(length, cursor) };
};

const otp = Component.define(ixOtpSpec);
const reducer = otp.update({
  InputCell: ($, { index, raw }) => {
    if ($.props.disabled) {
      return $.model;
    }
    const chars = ixOtpEffectiveChars($.props, $.model);
    const previous = chars[index] ?? '';
    const trimmed =
      raw.length > 1 && previous && raw.startsWith(previous) ? raw.slice(previous.length) : raw;
    const incoming = ixOtpKeep($.props.mode, trimmed);

    if (incoming.length === 0) {
      if (raw.length === 0 && previous) {
        const next = [...chars];
        next[index] = '';
        const value = next.join('');
        return $.evolve({
          chars: next,
          clearToken: $.props.clearToken,
        }).emit(ixOtpEvents.Changed({ value }));
      }
      return $.model;
    }

    if (incoming.length === 1) {
      const next = [...chars];
      next[index] = incoming;
      const value = next.join('');
      const nextFocus = index < $.props.length - 1 ? index + 1 : index;
      const evolved = $.evolve({
        chars: next,
        focused: nextFocus,
        clearToken: $.props.clearToken,
        focusSeq: $.model.focusSeq + 1,
      }).emit(ixOtpEvents.Changed({ value }));
      return ixOtpComplete(next) ? evolved.emit(ixOtpEvents.Completed({ value })) : evolved;
    }

    const filled = fillFrom(chars, $.props.mode, $.props.length, index, incoming);
    if (!filled) {
      return $.model;
    }
    const value = filled.next.join('');
    const evolved = $.evolve({
      chars: filled.next,
      focused: filled.focusIndex,
      clearToken: $.props.clearToken,
      focusSeq: $.model.focusSeq + 1,
    }).emit(ixOtpEvents.Changed({ value }));
    return ixOtpComplete(filled.next) ? evolved.emit(ixOtpEvents.Completed({ value })) : evolved;
  },
  KeyCell: ($, { index, key }) => {
    if ($.props.disabled) {
      return $.model;
    }
    const chars = ixOtpEffectiveChars($.props, $.model);
    if (key === 'Backspace') {
      const next = [...chars];
      if (chars[index]) {
        next[index] = '';
        return $.evolve({
          chars: next,
          clearToken: $.props.clearToken,
        }).emit(ixOtpEvents.Changed({ value: next.join('') }));
      }
      if (index > 0) {
        next[index - 1] = '';
        return $.evolve({
          chars: next,
          focused: index - 1,
          clearToken: $.props.clearToken,
          focusSeq: $.model.focusSeq + 1,
        }).emit(ixOtpEvents.Changed({ value: next.join('') }));
      }
      return $.model;
    }
    if (key === 'Delete') {
      const next = [...chars];
      next[index] = '';
      return $.evolve({
        chars: next,
        clearToken: $.props.clearToken,
      }).emit(ixOtpEvents.Changed({ value: next.join('') }));
    }
    if (key === 'ArrowLeft') {
      return $.evolve({
        focused: clampIndex($.props.length, index - 1),
        focusSeq: $.model.focusSeq + 1,
      });
    }
    if (key === 'ArrowRight') {
      return $.evolve({
        focused: clampIndex($.props.length, index + 1),
        focusSeq: $.model.focusSeq + 1,
      });
    }
    if (key === 'Home') {
      return $.evolve({ focused: 0, focusSeq: $.model.focusSeq + 1 });
    }
    if (key === 'End') {
      return $.evolve({ focused: $.props.length - 1, focusSeq: $.model.focusSeq + 1 });
    }
    return $.model;
  },
  PastedCell: ($, { index, text }) => {
    if ($.props.disabled) {
      return $.model;
    }
    const chars = ixOtpEffectiveChars($.props, $.model);
    const incoming = ixOtpKeep($.props.mode, text);
    const startIndex = incoming.length >= $.props.length ? 0 : index;
    const filled = fillFrom(chars, $.props.mode, $.props.length, startIndex, incoming);
    if (!filled) {
      return $.model;
    }
    const value = filled.next.join('');
    const evolved = $.evolve({
      chars: filled.next,
      focused: filled.focusIndex,
      clearToken: $.props.clearToken,
      focusSeq: $.model.focusSeq + 1,
    }).emit(ixOtpEvents.Changed({ value }));
    return ixOtpComplete(filled.next) ? evolved.emit(ixOtpEvents.Completed({ value })) : evolved;
  },
  ReplacedAll: ($, { text }) => {
    if ($.props.disabled) {
      return $.model;
    }
    const filtered = ixOtpKeep($.props.mode, text).slice(0, $.props.length);
    const next = globalThis.Array.from({ length: $.props.length }, (_, i) => filtered[i] ?? '');
    const value = next.join('');
    const active = Math.min(filtered.length, $.props.length - 1);
    const evolved = $.evolve({
      chars: next,
      focused: active,
      clearToken: $.props.clearToken,
    }).emit(ixOtpEvents.Changed({ value }));
    return ixOtpComplete(next) ? evolved.emit(ixOtpEvents.Completed({ value })) : evolved;
  },
  Focused: ($, { index }) => {
    const chars = ixOtpEffectiveChars($.props, $.model);
    const firstEmpty = chars.indexOf('');
    const target = firstEmpty !== -1 && firstEmpty < index ? firstEmpty : index;
    if ($.model.focused === target && $.props.clearToken === $.model.clearToken) {
      return $.model;
    }
    return $.evolve({
      chars,
      focused: target,
      clearToken: $.props.clearToken,
      focusSeq: target === index ? $.model.focusSeq : $.model.focusSeq + 1,
    });
  },
  Blurred: ($) => ($.model.focused === -1 ? $.model : $.evolve({ focused: -1 })),
});

type Update = Component.Update<
  typeof ixOtpSpec.model.Type,
  typeof ixOtpMessage.Type,
  typeof ixOtpEvents.Type,
  typeof ixOtpSpec.props.Type
>;

export const ixOtpState = {
  init: ($: { readonly props: IxOtpProps }): IxOtpModel => ({
    chars: ixOtpSeed($.props.mode, $.props.length, $.props.defaultValue),
    focused: -1,
    clearToken: $.props.clearToken,
    focusSeq: 0,
  }),
  update: ($: Update, message: typeof ixOtpMessage.Type) => reducer($, message),
};

export function ixOtpBindings<M>(options: IxOtpInputOptions<M>) {
  return {
    key: options.key,
    props: {
      length: options.length ?? 6,
      mode: options.mode ?? ('numeric' as const),
      defaultValue: options.defaultValue ?? '',
      status: options.status ?? ('idle' satisfies IxOtpStatus),
      errorMessage: options.errorMessage ?? '',
      successMessage: options.successMessage ?? '',
      hint: options.hint ?? '',
      label: options.label ?? 'Verification code',
      groupEvery: options.groupEvery ?? 3,
      disabled: options.disabled ?? false,
      autoFocus: options.autoFocus ?? false,
      focusOnError: options.focusOnError ?? true,
      clearToken: options.clearToken ?? 0,
      focusToken: options.focusToken ?? 0,
      fill: options.fill ?? false,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      Changed: ({ value }: { value: string }) => options.onChange?.(value),
      Completed: ({ value }: { value: string }) => options.onComplete?.(value),
    },
  };
}
