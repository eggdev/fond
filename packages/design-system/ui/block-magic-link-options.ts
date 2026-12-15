/** The intent that waits for the server, so its control shows pending and sends nothing twice. */
export type MagicLinkPending = 'email' | 'resend' | 'workAccount' | 'sso';

/** The words of the magic-link sign-in, in English by default. Product names stay out of them. */
export const blockMagicLinkLabels = {
  title: 'Sign in without a password',
  lede: 'We email you a link. Open it on this device and you are in.',
  workAccount: 'Continue with work account',
  sso: 'Continue with single sign-on',
  orEmail: 'or use your email',
  workEmail: 'Work email',
  emailPlaceholder: 'name@example.com',
  submit: 'Email me a sign-in link',
  legalLead: 'By continuing you agree to the',
  terms: 'terms of service',
  and: 'and the',
  privacy: 'privacy notice',
  didYouMean: 'Did you mean',
  /** On native, defaults to `'? Tap the button again to keep what you typed.'`. */
  keepTyped: '? Press Enter again to keep what you typed.',
  sentTitle: 'Check your inbox',
  sentLede: 'We sent a sign-in link to',
  sentLedeEnd: 'It works once, for 15 minutes.',
  openMail: 'Open your mail app',
  copySubject: 'Copy the subject',
  copied: 'Copied',
  copyFailed: 'Copy failed. Try again.',
  changeEmail: 'Use a different email',
  resend: 'Resend link',
  resendIn: 'Resend in',
  seconds: 's',
  doneTitle: 'You are signed in',
  doneLede: 'Taking you to your workspace.',
  emailRequired: 'Enter your work email.',
  emailInvalid: 'Add the @ and the domain, such as name@example.com.',
};
export type BlockMagicLinkLabels = { readonly [K in keyof typeof blockMagicLinkLabels]: string };

/**
 * The options of `BlockMagicLink`. Web and native take the same shape. The
 * block checks an address's shape and offers a fix for a mistyped domain; the
 * caller sends the link and answers with `sentTo`, `error`, `notice` and `done`.
 */
export type BlockMagicLinkOptions<M> = {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** The address the server sent a link to: the inbox step shows while it is set. */
  readonly sentTo?: string | undefined;
  /** The subject line of the email, which the user can copy to search the inbox. Left out, the copy button hides. */
  readonly subject?: string | undefined;
  /** Where the terms and the privacy notice live. Left out, the line under the button hides. */
  readonly legal?: { readonly termsHref: string; readonly privacyHref: string } | undefined;
  /** Seconds until another link can be sent; the caller counts them down. Default 0. */
  readonly resendInSeconds?: number | undefined;
  /** The server refused the address or resend, in the user's words. */
  readonly error?: string | undefined;
  /** What the server did, such as sending the link again. */
  readonly notice?: string | undefined;
  readonly pending?: MagicLinkPending | undefined;
  /** Signed in: the block shows its last step. */
  readonly done?: boolean | undefined;
  readonly labels?: Partial<BlockMagicLinkLabels> | undefined;
  /** Writes the copied subject. Default: the browser clipboard on web, the app's `DeviceClipboard` on native. */
  readonly writeText?: ((value: string) => Promise<unknown>) | undefined;
  /** An address to send a link to. Answer with `sentTo`, or with `error`. */
  readonly onSubmit?: ((email: string) => M | undefined) | undefined;
  readonly onResend?: ((email: string) => M | undefined) | undefined;
  /** The user wants another address: clear `sentTo`. */
  readonly onChangeEmail?: (() => M | undefined) | undefined;
  readonly onWorkAccount?: (() => M | undefined) | undefined;
  readonly onSso?: (() => M | undefined) | undefined;
  readonly onCopySubject?: (() => M | undefined) | undefined;
  /** Native: open the mail app. Left out on native, the button hides. Web links to `mailto:` itself. */
  readonly onOpenMail?: (() => M | undefined) | undefined;
};
