import type { Hue } from '@repo/design-system/ui/block-colors';
import { Schema } from 'effect';

export const FeatureStatus = Schema.Literals(['review', 'planned', 'progress', 'shipped']);
export type FeatureStatus = typeof FeatureStatus.Type;

export const FeatureIdea = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  status: FeatureStatus,
  area: Schema.String,
  votes: Schema.Number,
  voted: Schema.Boolean,
  comments: Schema.Number,
  age: Schema.Number,
  trend: Schema.Number,
  voters: Schema.Array(Schema.String),
});
export type FeatureIdea = typeof FeatureIdea.Type;

export const INITIAL_FEATURE_IDEAS: ReadonlyArray<FeatureIdea> = [
  {
    id: 'i1',
    title: "Two-way sync with the clinic's own calendar",
    status: 'planned',
    area: 'calendar',
    votes: 418,
    voted: false,
    comments: 41,
    age: 60,
    trend: 40,
    voters: ['Lena Fischer', 'Kofi Mensah'],
  },
  {
    id: 'i2',
    title: 'Let patients join a waitlist from the reminder text',
    status: 'progress',
    area: 'reminders',
    votes: 353,
    voted: true,
    comments: 38,
    age: 28,
    trend: 90,
    voters: ['Omar Haddad', 'Ruth Adeyemi'],
  },
  {
    id: 'i3',
    title: 'Split one invoice between two payers',
    status: 'shipped',
    area: 'billing',
    votes: 287,
    voted: false,
    comments: 19,
    age: 120,
    trend: 5,
    voters: ['Priya Nair', 'Amara Osei'],
  },
  {
    id: 'i4',
    title: 'Book a room and a practitioner in one step',
    status: 'review',
    area: 'rooms',
    votes: 164,
    voted: false,
    comments: 12,
    age: 9,
    trend: 70,
    voters: ['Hana Sato', 'Jonas Berg'],
  },
  {
    id: 'i5',
    title: 'Weekly no-show summary by email',
    status: 'planned',
    area: 'reports',
    votes: 133,
    voted: false,
    comments: 8,
    age: 42,
    trend: 20,
    voters: ['Jonas Berg', 'Omar Haddad'],
  },
  {
    id: 'i6',
    title: 'Patients upload a referral letter before the visit',
    status: 'review',
    area: 'patient-app',
    votes: 97,
    voted: false,
    comments: 15,
    age: 4,
    trend: 60,
    voters: ['Amara Osei', 'Priya Nair'],
  },
];

export const FEATURE_STATUS: Readonly<
  globalThis.Record<
    FeatureStatus,
    {
      readonly label: string;
      readonly hue: Hue | null;
      readonly hollow: boolean;
    }
  >
> = {
  review: { label: 'Under review', hue: null, hollow: true },
  planned: { label: 'Planned', hue: 'sky', hollow: true },
  progress: { label: 'In progress', hue: 'amber', hollow: false },
  shipped: { label: 'Shipped', hue: 'emerald', hollow: false },
};

export const FEATURE_AREAS: ReadonlyArray<{
  readonly id: string;
  readonly label: string;
  readonly hue: Hue;
}> = [
  { id: 'calendar', label: 'Calendar', hue: 'sky' },
  { id: 'reminders', label: 'Reminders', hue: 'violet' },
  { id: 'patient-app', label: 'Patient app', hue: 'pink' },
  { id: 'billing', label: 'Billing', hue: 'emerald' },
  { id: 'rooms', label: 'Rooms', hue: 'orange' },
  { id: 'reports', label: 'Reports', hue: 'amber' },
];

export const FEATURE_SORTS = [
  { id: 'top', label: 'Top' },
  { id: 'new', label: 'New' },
  { id: 'trending', label: 'Trending' },
] as const;

const STOP = new Set(
  'a an the to of and or in on at by for with from into as is it be we our my your you can could would should please let lets one new more less add make get use via than that this these those them their there here about after before between'.split(
    ' ',
  ),
);

const stems = (text: string): ReadonlyArray<string> =>
  text
    .toLowerCase()
    .replaceAll(/[^a-z0-9\s-]/gu, ' ')
    .split(/[\s-]+/u)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w));

export const similarFeatureIdeas = (
  typed: string,
  ideas: ReadonlyArray<FeatureIdea>,
): ReadonlyArray<FeatureIdea> => {
  const words = stems(typed);
  if (typed.trim().length < 3 || words.length === 0) {
    return [];
  }
  const trailing = /\s$/u.test(typed) ? '' : (words.at(-1) ?? '');
  const scored = ideas.map((idea) => {
    const theirs = stems(idea.title);
    const shared = new Set<string>();
    for (const w of words) {
      if (
        theirs.includes(w) ||
        (w === trailing && w.length >= 3 && theirs.some((t) => t.startsWith(w)))
      ) {
        shared.add(w);
      }
    }
    return { idea, shared: shared.size };
  });
  const need = words.length <= 2 ? 1 : 2;
  return scored
    .filter((s) => s.shared >= need)
    .toSorted((a, b) => b.shared - a.shared || b.idea.votes - a.idea.votes)
    .slice(0, 3)
    .map((s) => s.idea);
};

export const pluralWord = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
