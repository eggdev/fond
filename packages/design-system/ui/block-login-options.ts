/** Which sign-in the block draws: an emailed code (plain, beside art, or over art), a password, or sign up. */
export type LoginLayout = 'code' | 'centred' | 'split' | 'immersive' | 'signup';

/** The intent that waits for the server, so its control shows pending and sends nothing twice. */
export type LoginPending =
  | 'email'
  | 'code'
  | 'resend'
  | 'passkey'
  | 'workAccount'
  | 'sso'
  | 'password'
  | 'reset'
  | 'signup';

export type LoginPassword = {
  readonly email: string;
  readonly password: string;
  readonly keepSignedIn: boolean;
};

export type LoginSignUp = {
  readonly name: string;
  readonly organization: string;
  readonly email: string;
  readonly password: string;
};

/** The words of the sign-in forms, in English by default. Product names stay out of them. */
export const blockLoginLabels = {
  codeTitle: 'Sign in',
  codeLede: 'We send a six-digit code to your work email. No password to remember.',
  workEmail: 'Work email',
  emailPlaceholder: 'name@example.com',
  continue: 'Continue',
  or: 'or',
  passkey: 'Sign in with a passkey',
  workAccount: 'Continue with work account',
  sso: 'Continue with single sign-on',
  checkTitle: 'Check your email',
  checkLede: 'We sent a code to',
  checkLedeEnd: 'It works for 10 minutes.',
  codeLabel: 'Six-digit code',
  codeIncomplete: 'Enter all six digits.',
  checking: 'Checking the code…',
  verify: 'Verify and sign in',
  changeEmail: 'Use a different email',
  resend: 'Resend code',
  resendIn: 'Resend in',
  seconds: 's',
  passwordTitle: 'Welcome back',
  passwordLede: 'Sign in to your workspace.',
  email: 'Email',
  password: 'Password',
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  keepSignedIn: 'Keep me signed in',
  forgot: 'Forgot password?',
  signIn: 'Sign in',
  signupTitle: 'Create your account',
  signupLede: 'Bring your team later.',
  name: 'Your name',
  organization: 'Organization',
  optional: '(optional)',
  passwordHint: 'At least 8 characters. Mix in capitals, digits or symbols.',
  accept: 'I accept the terms of service and the data processing agreement.',
  createAccount: 'Create account',
  doneTitle: 'You are signed in',
  doneLede: 'Taking you to your workspace.',
  signupDoneTitle: 'Your account is ready',
  signupDoneLede: 'We sent a confirmation to your email.',
  emailRequired: 'Enter your work email.',
  emailInvalid: 'Add the @ and the domain, such as name@example.com.',
  ssoEmail: 'Enter your work email so we can find your single sign-on.',
  resetEmail: 'Enter your email first, then ask for a reset link.',
  passwordRequired: 'Enter your password.',
  passwordShort: 'Use at least 8 characters.',
  nameRequired: 'Enter your name.',
  acceptRequired: 'Accept the terms to create an account.',
};
export type BlockLoginLabels = { readonly [K in keyof typeof blockLoginLabels]: string };

/** A quote beside the split layout's art, such as a customer's words. */
export type LoginQuote = { readonly text: string; readonly caption: string };

/**
 * The options of `BlockLogin`. Web and native take the same shape. The block
 * checks what it can on the device (an address's shape, a password's length)
 * and sends each intent; the caller answers with `codeSentTo`, `codeStatus`,
 * `error`, `notice` and `done`.
 */
export type BlockLoginOptions<M> = {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** Default `code`. */
  readonly layout?: LoginLayout | undefined;
  /** The product's name beside its mark in the split layout. */
  readonly brandName?: string | undefined;
  /** The split layout's quote under its art. */
  readonly quote?: LoginQuote | undefined;
  /** The address the server sent a code to: the code step shows while it is set. */
  readonly codeSentTo?: string | undefined;
  /** Whether the server took the code. Default `idle`. */
  readonly codeStatus?: 'idle' | 'error' | 'success' | undefined;
  readonly codeError?: string | undefined;
  /** Seconds until a new code can be sent; the caller counts them down. Default 0. */
  readonly resendInSeconds?: number | undefined;
  /** The server refused the form, in the user's words, such as a wrong password. */
  readonly error?: string | undefined;
  /** What the server did, such as sending a reset link. */
  readonly notice?: string | undefined;
  /** The intent that waits for its answer. Its control shows pending and sends nothing twice; the other controls stay live. */
  readonly pending?: LoginPending | undefined;
  /** Signed in, or the account is made: the block shows its last step. */
  readonly done?: boolean | undefined;
  readonly labels?: Partial<BlockLoginLabels> | undefined;
  /** An address to send a code to. Answer with `codeSentTo`, or with `error`. */
  readonly onSubmitEmail?: ((email: string) => M | undefined) | undefined;
  /** A full code for the address. Answer with `codeStatus`, then `done`. */
  readonly onVerifyCode?: ((code: { email: string; code: string }) => M | undefined) | undefined;
  readonly onResendCode?: ((email: string) => M | undefined) | undefined;
  /** The user wants another address: clear `codeSentTo`. */
  readonly onChangeEmail?: (() => M | undefined) | undefined;
  readonly onPasskey?: (() => M | undefined) | undefined;
  readonly onWorkAccount?: (() => M | undefined) | undefined;
  /** Single sign-on for the address's domain. */
  readonly onSso?: ((email: string) => M | undefined) | undefined;
  readonly onSubmitPassword?: ((form: LoginPassword) => M | undefined) | undefined;
  /** Send a reset link to the address. Answer with `notice`. */
  readonly onForgotPassword?: ((email: string) => M | undefined) | undefined;
  readonly onSignUp?: ((form: LoginSignUp) => M | undefined) | undefined;
};

const EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/u;

/** What is wrong with an address, or `null` when it can be used. */
export function loginEmailProblem(value: string, labels: BlockLoginLabels): string | null {
  const text = value.trim();
  if (text === '') {
    return labels.emailRequired;
  }
  return EMAIL_RE.test(text) ? null : labels.emailInvalid;
}
