type OfferKind = 'plain' | 'pause' | 'note' | 'export';

export type Reason = {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly offer: {
    readonly kind: OfferKind;
    readonly title: string;
    readonly body: string;
    readonly price?: { readonly label: string; readonly value: string; readonly suffix: string };
    readonly accept: string;
    readonly done: string;
  };
};

export const REASONS: ReadonlyArray<Reason> = [
  {
    id: 'price',
    title: 'It costs too much',
    description: 'The plan is more than we can spend right now.',
    offer: {
      kind: 'plain',
      title: 'Move to Solo instead',
      body: 'Keep your patients, history and booking page for $29 a month. Solo covers one practitioner.',
      price: { label: 'Your price:', value: '$29', suffix: 'a month' },
      accept: 'Switch to Solo',
      done: 'You are on Solo from Dec 1, 2026, at $29 a month.',
    },
  },
  {
    id: 'usage',
    title: 'We do not use it enough',
    description: 'Bookings are slow, or the team has not settled in.',
    offer: {
      kind: 'pause',
      title: 'Pause instead of cancelling',
      body: 'Bookings close while paused. Everything is kept, and billing starts again on {date}.',
      price: { label: 'Your price:', value: '$0', suffix: 'a month' },
      accept: 'Pause for {months}',
      done: 'Your plan is paused until {date}. Nothing is billed until then.',
    },
  },
  {
    id: 'missing',
    title: 'Something is missing',
    description: 'We need a feature Fernhill does not have yet.',
    offer: {
      kind: 'note',
      title: 'Tell us what is missing',
      body: 'The product team reads every note and replies within two working days.',
      accept: 'Send and keep my plan',
      done: 'Thanks. The product team has your note, and your plan stays as it is.',
    },
  },
  {
    id: 'tool',
    title: 'We are moving to another tool',
    description: 'Our group picked a different system.',
    offer: {
      kind: 'export',
      title: 'Take your data with you',
      body: 'Download patients, visits and invoices as spreadsheet files, ready to import into your next system.',
      accept: 'Download my data',
      done: 'Your export is ready: 4 files, 2.3 MB.',
    },
  },
];

/** The date billing starts again for each month of pause on offer. */
const PAUSE_DATES: Readonly<globalThis.Record<number, string>> = {
  1: 'Jan 1, 2027',
  2: 'Feb 1, 2027',
  3: 'Mar 1, 2027',
};

export const PAUSE_CHOICES = [1, 2, 3] as const;

export const monthsLabel = (n: number): string => `${n} ${n === 1 ? 'month' : 'months'}`;

export const STEP_NAMES = ['Reason', 'Options', 'Confirm'] as const;

export const reasonOf = (id: string): Reason | undefined => REASONS.find((r) => r.id === id);

/** An offer's text with `{date}` and `{months}` filled in for a length of pause. */
export const fill = (text: string, months: number): string =>
  text.replace('{date}', PAUSE_DATES[months] ?? '').replace('{months}', monthsLabel(months));

export const NOTE_ID = 'cancel-flow-note';

/** The hold button's name: it says what to do, as the visible words do not. */
export const HOLD_NAME = 'Hold to cancel plan. Press and hold for a moment.';

export const BEFORE_YOU_GO = [
  'Your team keeps full access until Dec 1, 2026.',
  'Patients can no longer book online after that day.',
  'We keep your data for 90 days, then delete it.',
] as const;

/** A finished step's marker is the source's success green; the tokens' success fill is a different hue. */
export const DONE_FILL = 'oklch(0.45 0.1 150)';
/** The hold progress is the foreground color at 25%. */
export const HOLD_FILL = '#f7f8f840';
/** A picked reason is the accent at 10%. */
export const PICKED_WASH = '#5e6ad21a';
