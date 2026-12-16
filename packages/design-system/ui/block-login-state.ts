import * as BlockLabels from '@repo/design-system/ui/block-labels';
import * as UiBlockLoginOptions from '@repo/design-system/ui/block-login-options';
import type {
  BlockLoginLabels,
  BlockLoginOptions,
  LoginPending,
} from '@repo/design-system/ui/block-login-options';
import { Array, Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

/** The text fields of the three forms, as `Edited` names them. */
export type LoginTextField =
  | 'email'
  | 'pwEmail'
  | 'pw'
  | 'suName'
  | 'suClinic'
  | 'suEmail'
  | 'suPw';
/** The toggles of the forms, as `Flagged` names them. */
export type LoginFlagField = 'showPw' | 'keep' | 'suShow' | 'suAccept';

/** A code has this many digits. */
export const LOGIN_CODE_LENGTH = 6;

export const BlockLoginMessage = UiSchema.TaggedEnum({
  Edited: { field: Schema.String, value: Schema.String },
  Flagged: { field: Schema.String, on: Schema.Boolean },
  ContinuedEmail: {},
  CodeEdited: { value: Schema.String },
  VerifiedCode: { value: Schema.NullOr(Schema.String) },
  ResentCode: {},
  ChangedEmail: {},
  UsedPasskey: {},
  UsedWorkAccount: {},
  UsedSso: {},
  SubmittedPassword: {},
  ForgotPassword: {},
  SubmittedSignup: {},
});

const Message = BlockLoginMessage;

const blockLoginEvents = UiSchema.TaggedEnum({
  SubmitEmail: { email: Schema.String },
  VerifyCode: { email: Schema.String, code: Schema.String },
  ResendCode: { email: Schema.String },
  ChangeEmail: {},
  Passkey: {},
  WorkAccount: {},
  Sso: { email: Schema.String },
  SubmitPassword: { email: Schema.String, password: Schema.String, keepSignedIn: Schema.Boolean },
  ForgotPassword: { email: Schema.String },
  SignUp: {
    name: Schema.String,
    organization: Schema.String,
    email: Schema.String,
    password: Schema.String,
  },
});
const Events = blockLoginEvents;

export const blockLoginSpec = {
  name: 'DesignSystemBlockLogin',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    layout: Schema.Literals(['code', 'centred', 'split', 'immersive', 'signup']),
    brandName: Schema.String,
    quoteText: Schema.String,
    quoteCaption: Schema.String,
    codeSentTo: Schema.optional(Schema.String),
    codeStatus: Schema.Literals(['idle', 'error', 'success']),
    codeError: Schema.String,
    resendInSeconds: Schema.Number,
    error: Schema.String,
    notice: Schema.String,
    pending: Schema.String,
    done: Schema.Boolean,
    labels: Schema.Record(Schema.String, Schema.String),
  }),
  model: Schema.Struct({
    email: Schema.String,
    code: Schema.String,
    pwEmail: Schema.String,
    pw: Schema.String,
    showPw: Schema.Boolean,
    keep: Schema.Boolean,
    suName: Schema.String,
    suClinic: Schema.String,
    suEmail: Schema.String,
    suPw: Schema.String,
    suShow: Schema.Boolean,
    suAccept: Schema.Boolean,
    /** Problems found on the device, before asking the server. */
    errors: Schema.Record(Schema.String, Schema.String),
    focusSeq: Schema.Number,
  }),
  message: Message,
  events: blockLoginEvents,
} as const;

type Props = typeof blockLoginSpec.props.Type;
export type BlockLoginModel = typeof blockLoginSpec.model.Type;
type Update = Component.Update<
  BlockLoginModel,
  typeof Message.Type,
  typeof blockLoginEvents.Type,
  Props
>;

const definition = Component.define(blockLoginSpec);

function without(
  errors: Readonly<globalThis.Record<string, string>>,
  ...keys: ReadonlyArray<string>
): globalThis.Record<string, string> {
  const drop = new Set(keys);
  return Object.fromEntries(Object.entries(errors).filter(([k]) => !drop.has(k)));
}

/** The labels a view reads, typed again from the props' record. */
export const loginLabels = (props: Props): BlockLoginLabels =>
  BlockLabels.withLabels(UiBlockLoginOptions.blockLoginLabels, props.labels);

/**
 * Whether an intent waits for the server, so a second press of its control
 * sends nothing. Each intent guards only its own repeat: the other controls
 * stay live, and the caller decides what a second intent does.
 */
export const loginPending = (props: Props, intent: LoginPending) => props.pending === intent;

const TEXT_FIELDS = new Set(['email', 'pwEmail', 'pw', 'suName', 'suClinic', 'suEmail', 'suPw']);
const FLAG_FIELDS = new Set(['showPw', 'keep', 'suShow', 'suAccept']);

const update = definition.update({
  Edited: ($, { field, value }) =>
    TEXT_FIELDS.has(field)
      ? $.evolve({ [field]: value, errors: without($.model.errors, field) })
      : $.model,
  Flagged: ($, { field, on }) =>
    FLAG_FIELDS.has(field)
      ? $.evolve({ [field]: on, errors: without($.model.errors, field) })
      : $.model,
  ContinuedEmail: ($) => {
    const problem = UiBlockLoginOptions.loginEmailProblem($.model.email, loginLabels($.props));
    if (problem !== null) {
      return $.evolve({ errors: { ...$.model.errors, email: problem } });
    }
    return loginPending($.props, 'email')
      ? $.model
      : $.evolve({ code: '', focusSeq: $.model.focusSeq + 1 }).emit(
          Events.SubmitEmail({ email: $.model.email.trim() }),
        );
  },
  CodeEdited: ($, { value }) => $.evolve({ code: value, errors: without($.model.errors, 'code') }),
  VerifiedCode: ($, { value }) => {
    const code = value ?? $.model.code;
    if (code.length < LOGIN_CODE_LENGTH) {
      return $.evolve({ errors: { ...$.model.errors, code: loginLabels($.props).codeIncomplete } });
    }
    return loginPending($.props, 'code')
      ? $.model
      : $.evolve({ code }).emit(
          Events.VerifyCode({ email: $.props.codeSentTo ?? $.model.email.trim(), code }),
        );
  },
  ResentCode: ($) =>
    $.props.resendInSeconds > 0 || loginPending($.props, 'resend')
      ? $.model
      : $.evolve({ code: '', errors: without($.model.errors, 'code') }).emit(
          Events.ResendCode({ email: $.props.codeSentTo ?? $.model.email.trim() }),
        ),
  ChangedEmail: ($) =>
    $.evolve({
      code: '',
      errors: without($.model.errors, 'code'),
      focusSeq: $.model.focusSeq + 1,
    }).emit(Events.ChangeEmail()),
  UsedPasskey: ($) =>
    loginPending($.props, 'passkey') ? $.model : $.evolve({ errors: {} }).emit(Events.Passkey()),
  UsedWorkAccount: ($) =>
    loginPending($.props, 'workAccount')
      ? $.model
      : $.evolve({ errors: {} }).emit(Events.WorkAccount()),
  UsedSso: ($) => {
    if (UiBlockLoginOptions.loginEmailProblem($.model.email, loginLabels($.props)) !== null) {
      return $.evolve({ errors: { ...$.model.errors, email: loginLabels($.props).ssoEmail } });
    }
    return loginPending($.props, 'sso')
      ? $.model
      : $.evolve({ errors: {} }).emit(Events.Sso({ email: $.model.email.trim() }));
  },
  SubmittedPassword: ($) => {
    const labels = loginLabels($.props);
    const email = UiBlockLoginOptions.loginEmailProblem($.model.pwEmail, labels);
    const errors: globalThis.Record<string, string> = {};
    if (email !== null) {
      errors['pwEmail'] = email;
    }
    // Sign-in asks only for a password: the length rule is sign-up's, and the server judges the rest.
    if ($.model.pw === '') {
      errors['pw'] = labels.passwordRequired;
    }
    if (Array.isReadonlyArrayNonEmpty(Object.keys(errors))) {
      return $.evolve({ errors: { ...$.model.errors, ...errors } });
    }
    return loginPending($.props, 'password')
      ? $.model
      : $.evolve({ errors: {} }).emit(
          Events.SubmitPassword({
            email: $.model.pwEmail.trim(),
            password: $.model.pw,
            keepSignedIn: $.model.keep,
          }),
        );
  },
  ForgotPassword: ($) => {
    if (UiBlockLoginOptions.loginEmailProblem($.model.pwEmail, loginLabels($.props)) !== null) {
      return $.evolve({ errors: { ...$.model.errors, pwEmail: loginLabels($.props).resetEmail } });
    }
    return loginPending($.props, 'reset')
      ? $.model
      : $.evolve({ errors: without($.model.errors, 'pwEmail', 'pw') }).emit(
          Events.ForgotPassword({ email: $.model.pwEmail.trim() }),
        );
  },
  SubmittedSignup: ($) => {
    const labels = loginLabels($.props);
    const errors: globalThis.Record<string, string> = {};
    if ($.model.suName.trim() === '') {
      errors['suName'] = labels.nameRequired;
    }
    const email = UiBlockLoginOptions.loginEmailProblem($.model.suEmail, labels);
    if (email !== null) {
      errors['suEmail'] = email;
    }
    if ($.model.suPw.length < 8) {
      errors['suPw'] = labels.passwordShort;
    }
    if (!$.model.suAccept) {
      errors['suAccept'] = labels.acceptRequired;
    }
    if (Array.isReadonlyArrayNonEmpty(Object.keys(errors))) {
      return $.evolve({ errors: { ...$.model.errors, ...errors } });
    }
    return loginPending($.props, 'signup')
      ? $.model
      : $.evolve({ errors: {} }).emit(
          Events.SignUp({
            name: $.model.suName.trim(),
            organization: $.model.suClinic.trim(),
            email: $.model.suEmail.trim(),
            password: $.model.suPw,
          }),
        );
  },
});

export const blockLoginState = {
  init: definition.init((): BlockLoginModel => ({
    email: '',
    code: '',
    pwEmail: '',
    pw: '',
    showPw: false,
    keep: true,
    suName: '',
    suClinic: '',
    suEmail: '',
    suPw: '',
    suShow: false,
    suAccept: false,
    errors: {},
    focusSeq: 0,
  })),
  update: ($: Update, message: typeof Message.Type) => update($, message),
};

/** What `BlockLogin(h, options)` hands the component as props. */
export const blockLoginProps = <M>(options: BlockLoginOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  layout: options.layout ?? 'code',
  brandName: options.brandName ?? '',
  quoteText: options.quote?.text ?? '',
  quoteCaption: options.quote?.caption ?? '',
  ...(options.codeSentTo === undefined ? {} : { codeSentTo: options.codeSentTo }),
  codeStatus: options.codeStatus ?? 'idle',
  codeError: options.codeError ?? '',
  resendInSeconds: options.resendInSeconds ?? 0,
  error: options.error ?? '',
  notice: options.notice ?? '',
  pending: options.pending ?? '',
  done: options.done === true,
  labels: BlockLabels.withLabels(UiBlockLoginOptions.blockLoginLabels, options.labels),
});

type Event<T extends (typeof blockLoginEvents.Type)['_tag']> = Omit<
  Extract<typeof blockLoginEvents.Type, { readonly _tag: T }>,
  '_tag'
>;

/** The options' callbacks, bound to the component's events. */
export const blockLoginEmit = <M>(options: BlockLoginOptions<M>) => ({
  SubmitEmail: ({ email }: Event<'SubmitEmail'>) => options.onSubmitEmail?.(email),
  VerifyCode: (code: Event<'VerifyCode'>) => options.onVerifyCode?.(code),
  ResendCode: ({ email }: Event<'ResendCode'>) => options.onResendCode?.(email),
  ChangeEmail: () => options.onChangeEmail?.(),
  Passkey: () => options.onPasskey?.(),
  WorkAccount: () => options.onWorkAccount?.(),
  Sso: ({ email }: Event<'Sso'>) => options.onSso?.(email),
  SubmitPassword: (form: Event<'SubmitPassword'>) => options.onSubmitPassword?.(form),
  ForgotPassword: ({ email }: Event<'ForgotPassword'>) => options.onForgotPassword?.(email),
  SignUp: (form: Event<'SignUp'>) => options.onSignUp?.(form),
});

/** The code field's status: a device check first, then the server's answer. */
export function loginCodeStatus(props: Props, model: BlockLoginModel) {
  const local = model.errors['code'];
  if (local !== undefined) {
    return { status: 'error' as const, message: local };
  }
  return { status: props.codeStatus, message: props.codeError };
}
