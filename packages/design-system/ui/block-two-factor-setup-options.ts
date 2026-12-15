import type { BlockStatus } from '@repo/design-system/ui/block-labels';

/** A QR code drawn as one SVG path of unit squares on a grid of `size` modules. */
export type TwoFactorQr = { readonly path: string; readonly size: number };

/** The words of the setup flow, in English by default. Product names stay out of them. */
export const blockTwoFactorSetupLabels = {
  title: 'Two-factor sign-in',
  progress: 'Setup steps',
  stepScan: 'Scan',
  stepConfirm: 'Confirm',
  stepSave: 'Save codes',
  stepDone: 'done',
  scanTitle: 'Scan this code',
  scanLede: 'Open an app that makes time-based codes and add a new account with your camera.',
  qrLabel: 'QR code for the setup key. Scan it with an authenticator app, or type the key below.',
  scanTipApp: 'An authenticator app on your phone',
  scanTipManager: 'A password manager that keeps codes',
  scanTipDesktop: 'A desktop app for time-based codes',
  keyLede: 'Cannot scan? Type this key into the app instead.',
  keyLabel: 'Setup key',
  copy: 'Copy',
  copyAll: 'Copy all',
  copied: 'Copied',
  copyFailed: 'Copy failed',
  continue: 'Continue',
  confirmTitle: 'Enter the code from the app',
  confirmLede: 'The app now shows a six-digit code for this account. Type it before it changes.',
  codeLabel: 'Six-digit code from your authenticator app',
  codeIncomplete: 'Enter all six digits.',
  codeAccepted: 'Code accepted.',
  checking: 'Checking the code…',
  back: 'Back',
  confirm: 'Confirm code',
  saveTitle: 'Save your backup codes',
  saveLede:
    'If you lose your phone, each code signs you in once. Keep them somewhere other than the phone.',
  codesLabel: 'Backup codes',
  download: 'Download',
  saved: 'I saved these codes somewhere safe',
  turnOn: 'Turn on two-factor',
  doneTitle: 'Two-factor sign-in is on',
  doneLede: 'From now on you sign in with your password and a code from your app.',
  codesLeft: 'Backup codes left',
  retry: 'Try again',
};
export type BlockTwoFactorSetupLabels = {
  readonly [K in keyof typeof blockTwoFactorSetupLabels]: string;
};

/**
 * The options of `BlockTwoFactorSetup`. Web and native take the same shape.
 * The caller owns the secret and answers each intent: `onVerify` with
 * `codeStatus`, `onEnable` with `enabled`.
 */
export type BlockTwoFactorSetupOptions<M> = {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** The setup key the app takes when the user cannot scan, grouped for reading: `FHLC 7Q2M WX4K RZTA`. */
  readonly secret: string;
  /** The QR code of the setup URI. */
  readonly qr: TwoFactorQr;
  /** The one-time backup codes, shown once the code is accepted. */
  readonly backupCodes: ReadonlyArray<string>;
  /** The first line of the copied and downloaded codes, such as `Fernhill backup codes`. */
  readonly codesHeading: string;
  /** Web: the name of the downloaded file of codes, such as `fernhill-backup-codes.txt`. Native copies instead. */
  readonly codesFileName: string;
  /** Default `ready`. `loading` while the secret is made, `error` when it could not be. */
  readonly status?: BlockStatus | undefined;
  /** What went wrong, in the user's words, while `status` is `error`. */
  readonly errorMessage?: string | undefined;
  /** Whether the server took the code last sent. Reset it or set `verifyPending` on each `onVerify`. */
  readonly codeStatus?: 'idle' | 'error' | 'success' | undefined;
  /** Why the server refused the code, while `codeStatus` is `error`. */
  readonly codeError?: string | undefined;
  /** The code waits for the server's answer. */
  readonly verifyPending?: boolean | undefined;
  /** Two-factor sign-in is on: the flow shows its last step. */
  readonly enabled?: boolean | undefined;
  /** Turning it on waits for the server's answer. */
  readonly enablePending?: boolean | undefined;
  /** Why the server did not turn it on, in the user's words, next to Turn on. */
  readonly enableError?: string | undefined;
  /** The locale the count of codes prints in. Default: the runtime's. */
  readonly locale?: string | undefined;
  readonly labels?: Partial<BlockTwoFactorSetupLabels> | undefined;
  /** Writes the copied key and codes. Default: the browser clipboard on web, the app's `DeviceClipboard` on native. */
  readonly writeText?: ((value: string) => Promise<unknown>) | undefined;
  /** A full code to check. Answer with `codeStatus`. */
  readonly onVerify?: ((code: string) => M | undefined) | undefined;
  /** The user saved the codes and asked to turn two-factor on. Answer with `enabled`. */
  readonly onEnable?: (() => M | undefined) | undefined;
  readonly onRetry?: (() => M | undefined) | undefined;
};

/** The text of the copied and downloaded codes: the heading, then one numbered code a line. */
export const twoFactorCodesText = (heading: string, codes: ReadonlyArray<string>) =>
  `${heading}\n\n${codes.map((code, i) => `${i + 1}. ${code}`).join('\n')}\n`;
