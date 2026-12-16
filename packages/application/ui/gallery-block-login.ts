import { simulator } from '@repo/application/ui/gallery-simulator';
import * as Login from '@repo/design-system/fixtures/login';
import type { LoginLayout, LoginPending } from '@repo/design-system/ui/block-login-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** What the sign-in sample asks its stand-in server. */
export const LoginIntent = UiSchema.TaggedEnum({
  SubmitEmail: { email: Schema.String },
  VerifyCode: { email: Schema.String, code: Schema.String },
  ResendCode: { email: Schema.String },
  ChangeEmail: {},
  Passkey: {},
  WorkAccount: {},
  Sso: { email: Schema.String },
  SubmitPassword: { email: Schema.String, password: Schema.String },
  ForgotPassword: { email: Schema.String },
  SignUp: { email: Schema.String },
  /** One second of the resend wait: the server's clock, not the block's. */
  Tick: { clock: Schema.Number },
});
type Intent = typeof LoginIntent.Type;

const LoginData = Schema.Struct({
  layout: Schema.Literals(['code', 'centred', 'split', 'immersive', 'signup']),
  codeSentTo: Schema.NullOr(Schema.String),
  codeStatus: Schema.Literals(['idle', 'error', 'success']),
  codeError: Schema.String,
  resendIn: Schema.Number,
  /** Which wait the ticks belong to: a new wait or a new address starts another. */
  clock: Schema.Number,
  error: Schema.String,
  notice: Schema.String,
  done: Schema.Boolean,
});
type Data = typeof LoginData.Type;

const signedIn = (data: Data): Data => ({ ...data, done: true, error: '', notice: '' });
const tick = (data: Data) =>
  data.resendIn > 0 ? LoginIntent.Tick({ clock: data.clock }) : undefined;

const answer = (data: Data, intent: Intent): { data: Data; next?: Intent | undefined } =>
  LoginIntent.match(intent, {
    SubmitEmail: ({ email }) => {
      const next: Data = {
        ...data,
        codeSentTo: email,
        resendIn: Login.LOGIN_RESEND_SECONDS,
        clock: data.clock + 1,
        notice: '',
      };
      return { data: next, next: tick(next) };
    },
    VerifyCode: ({ code }) =>
      code === Login.LOGIN_SAMPLE_CODE
        ? { data: signedIn(data) }
        : {
            data: {
              ...data,
              codeStatus: 'error' as const,
              codeError: `That code does not match. Check the latest email and try again. Try ${Login.LOGIN_SAMPLE_CODE}.`,
            },
          },
    ResendCode: ({ email }) => {
      const next: Data = {
        ...data,
        resendIn: Login.LOGIN_RESEND_SECONDS,
        clock: data.clock + 1,
        notice: `We sent a new code to ${email}.`,
      };
      return { data: next, next: tick(next) };
    },
    ChangeEmail: () => ({ data }),
    Passkey: () => ({ data: signedIn(data) }),
    WorkAccount: () => ({ data: signedIn(data) }),
    Sso: () => ({ data: signedIn(data) }),
    SubmitPassword: ({ password }) =>
      password.toLowerCase().startsWith('wrong')
        ? {
            data: {
              ...data,
              error: 'That email and password do not match. Check them and try again.',
              notice: '',
            },
          }
        : { data: signedIn(data) },
    ForgotPassword: ({ email }) => ({
      data: { ...data, error: '', notice: `We sent a reset link to ${email}.` },
    }),
    SignUp: () => ({ data: signedIn(data) }),
    Tick: ({ clock }) => {
      if (clock !== data.clock) {
        return { data };
      }
      const next: Data = { ...data, resendIn: Math.max(0, data.resendIn - 1) };
      return { data: next, next: tick(next) };
    },
  });

/** The server answers in 600 ms, counts the resend wait down a second at a time, and takes only `LOGIN_SAMPLE_CODE`. */
export const loginSample = simulator({
  name: 'GalleryBlockLogin',
  data: LoginData,
  intent: LoginIntent,
  delayMs: (intent) => (intent._tag === 'Tick' ? 1000 : 600),
  asked: (data, intent): Data => {
    if (intent._tag === 'ChangeEmail') {
      // A new address starts over: the running wait's ticks no longer count.
      return {
        ...data,
        codeSentTo: null,
        codeStatus: 'idle',
        codeError: '',
        notice: '',
        resendIn: 0,
        clock: data.clock + 1,
      };
    }
    return intent._tag === 'VerifyCode' || intent._tag === 'SubmitPassword'
      ? { ...data, codeStatus: 'idle', codeError: '', error: '' }
      : data;
  },
  answer,
});

/** Which intent each pending control stands for. */
const PENDING: ReadonlyArray<readonly [Intent['_tag'], LoginPending]> = [
  ['SubmitEmail', 'email'],
  ['VerifyCode', 'code'],
  ['ResendCode', 'resend'],
  ['Passkey', 'passkey'],
  ['WorkAccount', 'workAccount'],
  ['Sso', 'sso'],
  ['SubmitPassword', 'password'],
  ['ForgotPassword', 'reset'],
  ['SignUp', 'signup'],
];

/** The intent the block shows pending: the first that waits, skipping the clock. */
export const loginPendingOf = (model: Parameters<typeof loginSample.pending>[0]) =>
  PENDING.find(([tag]) => loginSample.pending(model, (intent) => intent._tag === tag))?.[1];

/** The starting data of one layout. */
export const loginInitial = (layout: LoginLayout): typeof loginSample.spec.props.Type => ({
  initial: {
    layout,
    codeSentTo: null,
    codeStatus: 'idle',
    codeError: '',
    resendIn: 0,
    clock: 0,
    error: '',
    notice: '',
    done: false,
  },
});

export const LOGIN_LAYOUTS: ReadonlyArray<LoginLayout> = [
  'code',
  'centred',
  'split',
  'immersive',
  'signup',
];
export const loginBrand = { brandName: Login.LOGIN_BRAND, quote: Login.LOGIN_QUOTE };
