import * as BlockColors from '@repo/design-system/ui/block-colors';

export type Kind = 'Patients' | 'Bookings' | 'Help articles';

type SearchRecord = {
  readonly kind: Kind;
  readonly title: string;
  readonly meta: string;
  /** What the answer says about this record. */
  readonly gist: string;
};

/** Tailwind's blue 500 and blue 300, which the hue table has no entry for. */
export const blue = { fill: 'oklch(62.3% 0.214 259.815)', ink: 'oklch(80.9% 0.105 251.813)' };

export const BADGE: Readonly<
  globalThis.Record<Kind, { readonly label: string; readonly wash: string; readonly ink: string }>
> = {
  Patients: { label: 'Patient', wash: BlockColors.withAlpha(blue.fill, 0.2), ink: blue.ink },
  Bookings: {
    label: 'Booking',
    wash: BlockColors.withAlpha(BlockColors.hueColors.green.fill, 0.2),
    ink: BlockColors.hueColors.green.ink,
  },
  'Help articles': {
    label: 'Guide',
    wash: BlockColors.withAlpha(BlockColors.hueColors.amber.fill, 0.2),
    ink: BlockColors.hueColors.amber.ink,
  },
};
export const KINDS: ReadonlyArray<Kind> = ['Patients', 'Bookings', 'Help articles'];

const RECORDS: ReadonlyArray<SearchRecord> = [
  {
    kind: 'Patients',
    title: 'Maya Lindqvist',
    meta: 'Harbour Street, patient since 2023',
    gist: 'Maya Lindqvist is a Harbour Street patient since 2023.',
  },
  {
    kind: 'Patients',
    title: 'Noah Okafor',
    meta: 'Mill Lane, patient since 2021',
    gist: 'Noah Okafor is a Mill Lane patient since 2021.',
  },
  {
    kind: 'Patients',
    title: 'Priya Shah',
    meta: 'Northgate, patient since 2024',
    gist: 'Priya Shah is a Northgate patient since 2024.',
  },
  {
    kind: 'Patients',
    title: 'Tom Reyes',
    meta: 'The Quay, patient since 2022',
    gist: 'Tom Reyes is a patient at The Quay since 2022.',
  },
  {
    kind: 'Bookings',
    title: 'Physio review, Maya Lindqvist',
    meta: 'Tue 3 Nov, 9:30, Mill Lane room 2',
    gist: 'A physio review is booked for Tue 3 Nov at 9:30 in Mill Lane room 2.',
  },
  {
    kind: 'Bookings',
    title: 'Follow-up, Noah Okafor',
    meta: 'Wed 4 Nov, 14:00, Mill Lane room 1',
    gist: 'A follow-up is booked for Wed 4 Nov at 14:00 in Mill Lane room 1.',
  },
  {
    kind: 'Bookings',
    title: 'Consultation, Priya Shah',
    meta: 'Thu 5 Nov, 11:30, Northgate room 3',
    gist: 'A consultation is booked for Thu 5 Nov at 11:30 in Northgate room 3.',
  },
  {
    kind: 'Bookings',
    title: 'Check-up, Tom Reyes',
    meta: 'Mon 2 Nov, 8:15, The Quay room 2',
    gist: 'A check-up was booked for Mon 2 Nov at 8:15 in The Quay room 2.',
  },
  {
    kind: 'Help articles',
    title: 'Set a late cancellation fee',
    meta: 'Billing, 2 min read',
    gist: 'A late cancellation fee is set per clinic under billing.',
  },
  {
    kind: 'Help articles',
    title: 'Add a room to a clinic',
    meta: 'Rooms, 3 min read',
    gist: 'Rooms are added to a clinic under settings, then show in the calendar.',
  },
  {
    kind: 'Help articles',
    title: 'Move a booking to another room',
    meta: 'Bookings, 2 min read',
    gist: 'A booking moves to another room by dragging it in the calendar.',
  },
  {
    kind: 'Help articles',
    title: 'Reminder texts, step by step',
    meta: 'Messages, 4 min read',
    gist: 'Reminder texts are set per clinic and go out before each visit.',
  },
];

const TRY = ['Okafor', 'late cancellation', 'Mill Lane'] as const;
export const INITIAL_RECENT = ['Maya', 'room 2'] as const;

/** The records a query matches, in group order: title or detail contains it. */
export const search = (query: string): ReadonlyArray<SearchRecord> => {
  const q = query.trim().toLowerCase();
  if (q === '') {
    return [];
  }
  return KINDS.flatMap((kind) =>
    RECORDS.filter(
      (r) =>
        r.kind === kind && (r.title.toLowerCase().includes(q) || r.meta.toLowerCase().includes(q)),
    ),
  );
};

/** A word with the space after it, or the number of a record that backs the words before it. */
export type Piece = { readonly t: string } | { readonly c: number };

const words = (text: string): ReadonlyArray<Piece> =>
  (text.match(/\S+\s*/gu) ?? []).map((t) => ({ t }));
const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];

/** The answer for a query: how many records match, then a line for the top two, each cited. */
export const answerPieces = (query: string): ReadonlyArray<Piece> => {
  const q = query.trim();
  const found = search(q);
  if (found.length === 0) {
    return words(`No records match “${q}”. Try a patient name, a room or a clinic. `);
  }
  const count = found.length;
  const head = `${NUMBER_WORDS[count] ?? String(count)} ${count === 1 ? 'record matches' : 'records match'} “${q}”. `;
  return [
    ...words(head),
    ...found
      .slice(0, 2)
      .flatMap((r, i): ReadonlyArray<Piece> => [...words(`${r.gist} `), { c: i + 1 }]),
  ];
};

/** Beats of waiting before the first word. */
export const LEAD = 8;

export const plainAnswer = (pieces: ReadonlyArray<Piece>) =>
  pieces
    .map((p) => ('t' in p ? p.t : `[${p.c}] `))
    .join('')
    .replaceAll(/\s+/gu, ' ')
    .trim();

export type Entry =
  | { readonly type: 'recent'; readonly query: string }
  | { readonly type: 'try'; readonly query: string }
  | { readonly type: 'ask' }
  | { readonly type: 'record'; readonly record: SearchRecord; readonly n: number };

export const entriesFor = (query: string, recents: ReadonlyArray<string>): ReadonlyArray<Entry> =>
  query.trim() === ''
    ? [
        ...recents.map((q): Entry => ({ type: 'recent', query: q })),
        ...TRY.map((q): Entry => ({ type: 'try', query: q })),
      ]
    : [
        { type: 'ask' },
        ...search(query).map((record, i): Entry => ({ type: 'record', record, n: i + 1 })),
      ];

export function textOf(e: Entry): string {
  if (e.type === 'ask') {
    return 'Ask';
  }
  return e.type === 'record' ? e.record.title : e.query;
}

/** The title split around the part the query matched. */
export function splitMatch(text: string, query: string) {
  const q = query.trim();
  const at = q === '' ? -1 : text.toLowerCase().indexOf(q.toLowerCase());
  if (at < 0) {
    return { before: text, match: '', after: '' };
  }
  return {
    before: text.slice(0, at),
    match: text.slice(at, at + q.length),
    after: text.slice(at + q.length),
  };
}
