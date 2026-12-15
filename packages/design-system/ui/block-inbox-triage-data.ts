import type { Hue } from '@repo/design-system/ui/block-colors';

export type InboxFolder = 'inbox' | 'snoozed' | 'archive';

export type InboxThread = {
  readonly id: string;
  readonly who: string;
  readonly hue: Hue;
  readonly subject: string;
  readonly body: string;
  readonly day: number;
  readonly at: number;
  readonly unread: boolean;
  readonly folder: string;
  readonly rank: number;
};

export const INBOX_THREADS: ReadonlyArray<InboxThread> = [
  {
    id: 'm1',
    who: 'Grace Whitfield',
    hue: 'pink',
    subject: "Can I move Thursday's physio?",
    body: 'Hi, my son has a school play on Thursday afternoon. Could we move his 15:30 physio with Dr Haddad to Friday morning, any time before 11? Thank you, Grace.',
    day: 0,
    at: 10 * 60 + 48,
    unread: true,
    folder: 'inbox',
    rank: 0,
  },
  {
    id: 'm2',
    who: 'Dr Omar Haddad',
    hue: 'indigo',
    subject: 'Running 20 minutes late',
    body: 'Traffic on the ring road. Please let my 9:00 and 9:20 know I will be about 20 minutes late, and offer them the 12:40 slot if they would rather not wait.',
    day: 0,
    at: 8 * 60 + 41,
    unread: true,
    folder: 'inbox',
    rank: 1,
  },
  {
    id: 'm3',
    who: 'Fernhill billing',
    hue: 'emerald',
    subject: 'Your November invoice is ready',
    body: 'The invoice for Harbour Street covers 4 practitioners and 1,284 reminders. It will be paid by card on November 5. No action is needed.',
    day: 1,
    at: 9 * 60,
    unread: true,
    folder: 'inbox',
    rank: 2,
  },
  {
    id: 'm4',
    who: 'Samuel Okafor',
    hue: 'sky',
    subject: 'Lost my reminder link',
    body: 'I deleted the text with my booking link by mistake. My appointment is on the 4th with the dentist. Can you send it again to the same number?',
    day: 1,
    at: 8 * 60,
    unread: false,
    folder: 'inbox',
    rank: 3,
  },
  {
    id: 'm5',
    who: 'Mill Lane clinic',
    hue: 'orange',
    subject: 'Borrowing room 2 next week',
    body: 'Our treatment room is being repainted on Monday and Tuesday. Could Dr Fischer use your room 2 from 13:00 to 17:00 on both days?',
    day: 2,
    at: 15 * 60,
    unread: false,
    folder: 'inbox',
    rank: 4,
  },
  {
    id: 'm6',
    who: 'Ines Varga',
    hue: 'violet',
    subject: 'Rota swap on Friday',
    body: 'Could the front desk cover my Friday morning if I take Monday afternoon instead? I have asked Kofi already.',
    day: 3,
    at: 11 * 60,
    unread: false,
    folder: 'snoozed',
    rank: 5,
  },
  {
    id: 'm7',
    who: 'Fernhill bookings',
    hue: 'amber',
    subject: 'Your booking page is live',
    body: 'Patients can now book Harbour Street online. Share the link from Settings, then Booking page.',
    day: 4,
    at: 9 * 60 + 30,
    unread: false,
    folder: 'archive',
    rank: 6,
  },
];

export const INBOX_FOLDERS: ReadonlyArray<{ readonly id: InboxFolder; readonly label: string }> = [
  { id: 'inbox', label: 'Inbox' },
  { id: 'snoozed', label: 'Snoozed' },
  { id: 'archive', label: 'Archive' },
];

export const INBOX_EMPTY: Readonly<globalThis.Record<InboxFolder, readonly [string, string]>> = {
  inbox: ['Inbox zero', 'Every message here has been dealt with.'],
  snoozed: ['Nothing snoozed', 'Press s on a message to bring it back on Monday.'],
  archive: ['Nothing archived', 'Press e on a message to put it away.'],
};

const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (minutes: number) => `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;

export const stampOf = (daysBack: number, minutes: number): string => {
  if (daysBack === 0) {
    return hhmm(minutes);
  }
  return daysBack === 1 ? 'Yesterday' : `Oct ${31 - daysBack}`;
};

export const initialsOf = (name: string): string =>
  name
    .split(/\s+/u)
    .filter((w) => w !== '' && !/^(dr|the)$/iu.test(w))
    .map((w) => w.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();

export const visibleThreads = (
  threads: ReadonlyArray<InboxThread>,
  folder: string,
  unreadOnly: boolean,
  open: string,
): ReadonlyArray<InboxThread> =>
  threads
    .filter((t) => t.folder === folder && (!unreadOnly || t.unread || t.id === open))
    .toSorted((a, b) => a.rank - b.rank);
