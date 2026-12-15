import type { Hue } from '@repo/design-system/ui/block-colors';

export const AGENT = {
  name: 'Priya Nair',
  first: 'Priya',
  initials: 'PN',
  hue: 'amber' satisfies Hue,
} as const;

export type ConvMessage = {
  readonly id: string;
  readonly from: 'me' | 'agent' | 'note';
  readonly text: string;
  /** Minutes after midnight. */
  readonly at: number;
  /** An object URL of a picture sent with the message. */
  readonly image: string;
  /** The label of a button under the message. */
  readonly action: string;
};

export const START: ReadonlyArray<ConvMessage> = [
  {
    id: 's1',
    from: 'me',
    text: 'Hi, since this morning our Tuesday sessions show Mill Lane instead of Harbour Street. Patients are getting the wrong address in their reminders.',
    at: 9 * 60 + 12,
    image: '',
    action: '',
  },
  {
    id: 's2',
    from: 'agent',
    text: 'Thanks Lena, I can see it. Last night the sessions were copied from the Mill Lane template, so they took its address.',
    at: 9 * 60 + 15,
    image: '',
    action: '',
  },
  {
    id: 's3',
    from: 'agent',
    text: 'I have moved all 14 Tuesday sessions back to Harbour Street, and reminders sent from now on carry the right address. Could you check that they look right?',
    at: 9 * 60 + 16,
    image: '',
    action: 'Open Tuesday sessions',
  },
];

export const QUICK: ReadonlyArray<string> = [
  'They look right now',
  'Two still show Mill Lane',
  'Can you resend the reminders?',
];

export const REPLIES: Readonly<globalThis.Record<string, string>> = {
  'They look right now':
    "Great. I have also added a check so a template copy can never change a clinic's address again.",
  'Two still show Mill Lane':
    'Thank you for checking. Send me the names of the two sessions and I will fix them now.',
  'Can you resend the reminders?':
    'Yes, I have queued them. Patients get the corrected address within five minutes.',
};

export const FALLBACK_REPLY = 'Thanks, I am on it. I will reply here within a few minutes.';

export const MAX_IMAGE = 5 * 1024 * 1024;

const pad = (n: number) => String(n).padStart(2, '0');

/** Minutes after midnight as `09:12`. */
export const hhmm = (minutes: number) =>
  `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;

export const kb = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
