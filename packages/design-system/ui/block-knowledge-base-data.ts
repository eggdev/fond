import * as BlockColors from '@repo/design-system/ui/block-colors';
import { Schema } from 'effect';

export type KbTone = 'blue' | 'green' | 'orange' | 'violet' | 'pink';

export const KB_TONE_COLORS: Readonly<globalThis.Record<KbTone, string>> = {
  blue: BlockColors.hueColors.sky.fill,
  green: BlockColors.hueColors.emerald.fill,
  orange: BlockColors.hueColors.orange.fill,
  violet: BlockColors.hueColors.violet.fill,
  pink: BlockColors.hueColors.pink.fill,
};

export const KB_TONES: ReadonlyArray<KbTone> = ['blue', 'green', 'orange', 'violet', 'pink'];

const KbKindSchema = Schema.Literals(['file', 'web', 'folder']);

const KbSourceStateSchema = Schema.Literals(['ready', 'indexing', 'paused', 'failed']);

export const KbSourceSchema = Schema.Struct({
  id: Schema.Number,
  name: Schema.String,
  kind: KbKindSchema,
  pages: Schema.Number,
  passages: Schema.Number,
  tokens: Schema.Number,
  added: Schema.String,
  progress: Schema.Number,
  state: KbSourceStateSchema,
  tone: Schema.Literals(['blue', 'green', 'orange', 'violet', 'pink']),
  rate: Schema.optional(Schema.Number),
});

export type KbSource = typeof KbSourceSchema.Type;

export const KbPassageSchema = Schema.Struct({
  source: Schema.Number,
  where: Schema.String,
  text: Schema.String,
});

export type KbPassage = typeof KbPassageSchema.Type;

export const INITIAL_KB_SOURCES: ReadonlyArray<KbSource> = [
  {
    id: 1,
    name: 'Cancellation and no-show policy.pdf',
    kind: 'file',
    pages: 9,
    passages: 34,
    tokens: 14_200,
    added: 'Oct 14',
    progress: 100,
    state: 'ready',
    tone: 'green',
  },
  {
    id: 2,
    name: 'Practitioner handbook 2026.pdf',
    kind: 'file',
    pages: 48,
    passages: 162,
    tokens: 71_800,
    added: 'Oct 9',
    progress: 100,
    state: 'ready',
    tone: 'blue',
  },
  {
    id: 3,
    name: 'Room setup guide.docx',
    kind: 'file',
    pages: 14,
    passages: 51,
    tokens: 19_400,
    added: 'Oct 2',
    progress: 100,
    state: 'ready',
    tone: 'orange',
  },
  {
    id: 4,
    name: 'Billing and insurance notes.pdf',
    kind: 'file',
    pages: 22,
    passages: 88,
    tokens: 33_100,
    added: 'Oct 20',
    progress: 61,
    state: 'failed',
    tone: 'violet',
  },
  {
    id: 5,
    name: 'help.fernhill.app/front-desk',
    kind: 'web',
    pages: 31,
    passages: 77,
    tokens: 28_900,
    added: 'Oct 21',
    progress: 89,
    state: 'indexing',
    tone: 'pink',
    rate: 1,
  },
];

export const KB_EMBEDS = ['Fern embed 2', 'Fern embed 2 small', 'Fern embed 1'] as const;
export const KB_STEP = 5;
export const KB_BEAT_MS = 420;

export const KB_STAGE_COLORS: ReadonlyArray<string> = [
  BlockColors.hueColors.sky.fill,
  BlockColors.hueColors.emerald.fill,
  BlockColors.hueColors.orange.fill,
  BlockColors.hueColors.violet.fill,
];
const KB_STAGE_NAMES = ['Reading', 'Splitting', 'Embedding', 'Storing'] as const;

export const KB_SUGGESTIONS: ReadonlyArray<string> = [
  'What is the no-show fee?',
  'How do I reset a room?',
  'When are invoices sent?',
];

const tokenText = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));

export const kbPlural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

export const kbMetaOf = (s: KbSource) => {
  if (s.state === 'failed') {
    return `Embedding stopped after ${Math.round((s.passages * s.progress) / 100)} of ${s.passages} passages`;
  }
  let tail = 'syncing';
  if (s.state === 'ready') {
    tail = `added ${s.added}`;
  } else if (s.state === 'paused') {
    tail = 'paused';
  }
  return `${s.pages} ${s.pages === 1 ? 'page' : 'pages'}, ${s.passages} passages, ${tokenText(s.tokens)} tokens, ${tail}`;
};

export const kbStatusText = (s: KbSource) => {
  if (s.state === 'ready') {
    return 'Ready to search';
  }
  if (s.state === 'failed') {
    return `Embedding stopped after ${Math.round((s.passages * s.progress) / 100)} of ${s.passages} passages`;
  }
  if (s.state === 'paused') {
    return `Paused, ${s.progress}%`;
  }
  return `${KB_STAGE_NAMES[Math.min(3, Math.floor(s.progress / 25))] ?? 'Reading'}, ${s.progress}%`;
};

const KB_CORPUS: ReadonlyArray<KbPassage> = [
  {
    source: 1,
    where: 'Page 2',
    text: 'Patients can cancel or move a booking up to 24 hours before the visit at no cost. A cancellation inside 24 hours carries a late fee of $25, which the front desk can waive once a year per patient.',
  },
  {
    source: 1,
    where: 'Page 5',
    text: 'A missed visit with no call is a no-show. The late fee applies to no-shows too, and the slot is released to the waiting list ten minutes after the start time.',
  },
  {
    source: 2,
    where: 'Page 31',
    text: 'A patient who misses three visits in a year without a call gets a letter from the clinic manager. The fourth missed visit moves them to pay at booking.',
  },
  {
    source: 2,
    where: 'Page 17',
    text: 'When a patient cancels on the day, mark the slot as open straight away so the waiting list can offer it. Do not book a personal break into a slot a patient gave back.',
  },
  {
    source: 2,
    where: 'Page 8',
    text: 'New practitioners shadow two full clinic days before they take their own list. Their first week has no more than six visits a day.',
  },
  {
    source: 3,
    where: 'Page 3',
    text: 'Reset the room on the same day after each patient: wipe the couch, change the paper roll and check the day sheet for the next visit before you open the door.',
  },
  {
    source: 3,
    where: 'Page 9',
    text: 'Each room has a label with its number and the equipment it holds. If a device is missing, log it in the room sheet and tell the practice manager.',
  },
  {
    source: 4,
    where: 'Page 6',
    text: 'No fee applies when a patient cancels on the same day because they are ill, as long as they tell the clinic before the visit starts. Note the reason in the booking so the fee is not charged later.',
  },
  {
    source: 4,
    where: 'Page 12',
    text: 'Invoices are sent the day after a visit. A reminder goes out after fourteen days, and the front desk can set up a payment plan over three months.',
  },
  {
    source: 5,
    where: 'Section 4',
    text: 'A patient can cancel from the reminder text by replying C. The booking page shows the cancellation fee before they confirm, so the patient sees the cost first.',
  },
  {
    source: 5,
    where: 'Section 2',
    text: 'Patients book online from the front desk page. They pick a practitioner, a day and a time, and get a confirmation by text and email.',
  },
  {
    source: 5,
    where: 'Section 7',
    text: 'Opening hours change on bank holidays. The front desk page shows the new hours a week before and the phone message is updated that morning.',
  },
];

const STOP = new Set([
  'a',
  'an',
  'the',
  'is',
  'are',
  'was',
  'were',
  'do',
  'does',
  'did',
  'how',
  'what',
  'when',
  'where',
  'which',
  'who',
  'why',
  'can',
  'i',
  'we',
  'you',
  'to',
  'of',
  'in',
  'on',
  'for',
  'and',
  'or',
  'if',
  'it',
  'my',
  'our',
  'your',
  'me',
  'be',
  'at',
  'by',
  'with',
  'about',
  'this',
  'that',
  'there',
]);

const canon = (w: string): string => {
  if (/^(no-?shows?|miss(es|ed)?)$/u.test(w)) {
    return 'noshow';
  }
  if (/^(fees?|costs?|charges?|charged|price|prices)$/u.test(w)) {
    return 'fee';
  }
  if (/^cancel(s|led|ling|lation|lations)?$/u.test(w)) {
    return 'cancel';
  }
  if (/^(books?|booked|booking|bookings)$/u.test(w)) {
    return 'book';
  }
  if (/^(rooms?)$/u.test(w)) {
    return 'room';
  }
  return w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w;
};

const words = (text: string): ReadonlyArray<string> =>
  text
    .toLowerCase()
    .split(/[^a-z0-9$-]+/u)
    .filter((w) => w !== '' && w !== '-');

export type KbHit = {
  readonly passage: KbPassage;
  readonly index: number;
  readonly source: KbSource;
  readonly matched: ReadonlyArray<string>;
  readonly cover: number;
  readonly base: number;
  readonly reranked: number;
};

export const kbSearch = (
  query: string,
  sources: ReadonlyArray<KbSource>,
  uploaded: ReadonlyArray<KbPassage>,
): ReadonlyArray<KbHit> => {
  const asked = words(query).filter((w) => !STOP.has(w));
  const terms = [...new Set(asked.map(canon))];
  if (terms.length === 0) {
    return [];
  }
  const live = new Map(sources.filter((s) => s.state === 'ready').map((s) => [s.id, s]));
  const hits: KbHit[] = [];
  for (const [index, p] of [...KB_CORPUS, ...uploaded].entries()) {
    const source = live.get(p.source);
    if (source === undefined) {
      continue;
    }
    const have = new Set(
      [...words(p.text), ...(p.where === 'File' ? words(source.name) : [])].map(canon),
    );
    const matched = asked.filter(
      (w, i) => have.has(canon(w)) && asked.findIndex((x) => canon(x) === canon(w)) === i,
    );
    if (matched.length === 0) {
      continue;
    }
    const cover = matched.length / terms.length;
    const nudge = ((index * 7) % 5) * 0.02;
    hits.push({
      passage: p,
      index,
      source,
      matched,
      cover,
      base: Math.min(0.97, 0.35 + 0.45 * cover + nudge),
      reranked: Math.min(0.98, 0.25 + 0.55 * cover + (cover === 1 ? 0.18 : 0) + nudge / 2),
    });
  }
  return hits;
};
