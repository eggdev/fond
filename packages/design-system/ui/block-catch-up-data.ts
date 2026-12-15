type Rank = 'needs' | 'decided' | 'done' | 'info';

export type RankSpec = {
  readonly id: Rank;
  readonly label: string;
  readonly color: string;
};

export const RANKS: ReadonlyArray<RankSpec> = [
  { id: 'needs', label: 'Needs you', color: 'oklch(0.75 0.183 55.934)' },
  { id: 'decided', label: 'Decided', color: 'oklch(0.702 0.183 293.541)' },
  { id: 'done', label: 'Done', color: 'oklch(0.792 0.209 151.711)' },
  { id: 'info', label: 'For your information', color: 'oklch(0.707 0.165 254.624)' },
];

export const TOOLS = [
  {
    id: 'Calendar',
    letter: 'C',
    bg: 'oklch(0.623 0.214 259.815 / 0.2)',
    fg: 'oklch(0.809 0.105 251.813)',
  },
  {
    id: 'Inbox',
    letter: 'I',
    bg: 'oklch(0.705 0.213 47.604 / 0.2)',
    fg: 'oklch(0.837 0.128 66.29)',
  },
  {
    id: 'Ledger',
    letter: 'L',
    bg: 'oklch(0.696 0.17 162.48 / 0.2)',
    fg: 'oklch(0.845 0.143 164.978)',
  },
  {
    id: 'Huddle',
    letter: 'H',
    bg: 'oklch(0.606 0.25 292.717 / 0.2)',
    fg: 'oklch(0.811 0.111 293.571)',
  },
] as const;

type ToolId = (typeof TOOLS)[number]['id'];

export type Hue = 'emerald' | 'violet' | 'sky' | 'pink' | 'orange' | 'amber';

export const HUE_COLORS: globalThis.Record<Hue, { readonly bg: string; readonly fg: string }> = {
  emerald: { bg: 'oklch(0.696 0.17 162.48 / 0.2)', fg: 'oklch(0.845 0.143 164.978)' },
  violet: { bg: 'oklch(0.606 0.25 292.717 / 0.2)', fg: 'oklch(0.811 0.111 293.571)' },
  sky: { bg: 'oklch(0.685 0.169 237.323 / 0.2)', fg: 'oklch(0.828 0.111 230.318)' },
  pink: { bg: 'oklch(0.656 0.241 354.308 / 0.2)', fg: 'oklch(0.823 0.12 346.018)' },
  orange: { bg: 'oklch(0.705 0.213 47.604 / 0.2)', fg: 'oklch(0.837 0.128 66.29)' },
  amber: { bg: 'oklch(0.769 0.188 70.08 / 0.2)', fg: 'oklch(0.879 0.169 91.605)' },
};

type Person = {
  readonly name: string;
  readonly hue: Hue;
};

const LENA: Person = { name: 'Lena Brooks', hue: 'emerald' };
const SAM: Person = { name: 'Sam Ibarra', hue: 'violet' };
const AYO: Person = { name: 'Ayo Okafor', hue: 'sky' };
const MAYA: Person = { name: 'Maya Hart', hue: 'pink' };
const TOM: Person = { name: 'Tom Reyes', hue: 'orange' };
const SARA: Person = { name: 'Sara Lindqvist', hue: 'amber' };

export type CatchUpUpdate = {
  readonly id: string;
  readonly rank: Rank;
  readonly tool: ToolId;
  readonly text: string;
  readonly people: ReadonlyArray<Person>;
  readonly meta: string;
  readonly age: number;
};

export const UPDATES: ReadonlyArray<CatchUpUpdate> = [
  {
    id: 'rota',
    rank: 'needs',
    tool: 'Huddle',
    text: 'Dr Okafor asked you to approve two extra Saturday sessions at Mill Lane.',
    people: [AYO],
    meta: 'Rota request',
    age: 5,
  },
  {
    id: 'ticket',
    rank: 'needs',
    tool: 'Inbox',
    text: 'A patient disputed a $40 late cancellation fee and wants a reply by Friday.',
    people: [LENA],
    meta: 'Ticket 3318',
    age: 1,
  },
  {
    id: 'lease',
    rank: 'needs',
    tool: 'Ledger',
    text: 'The Northgate lease renewal needs your signature before the 14th.',
    people: [TOM],
    meta: 'Lease NG-2',
    age: 6,
  },
  {
    id: 'reminders',
    rank: 'decided',
    tool: 'Huddle',
    text: 'The team chose to send reminder texts 48 hours ahead instead of 24.',
    people: [SAM, AYO],
    meta: 'Thread 912',
    age: 1,
  },
  {
    id: 'hours',
    rank: 'decided',
    tool: 'Calendar',
    text: 'Harbour Street will close at 6 pm on Fridays from December.',
    people: [MAYA],
    meta: 'Hours change',
    age: 2,
  },
  {
    id: 'forms',
    rank: 'decided',
    tool: 'Huddle',
    text: 'New patients will fill in their forms online before the first visit.',
    people: [SARA],
    meta: 'Thread 874',
    age: 4,
  },
  {
    id: 'room3',
    rank: 'done',
    tool: 'Calendar',
    text: 'Room 3 at The Quay is back in the booking calendar after repairs.',
    people: [TOM],
    meta: 'Room 3',
    age: 3,
  },
  {
    id: 'waitlist',
    rank: 'done',
    tool: 'Calendar',
    text: 'The October waitlist report was filed and sent to each clinic lead.',
    people: [MAYA],
    meta: 'Waitlist report',
    age: 5,
  },
  {
    id: 'noshows',
    rank: 'info',
    tool: 'Calendar',
    text: 'No-shows fell to 4.1% this week, the lowest since March.',
    people: [LENA],
    meta: 'Weekly report',
    age: 1,
  },
  {
    id: 'staff',
    rank: 'info',
    tool: 'Huddle',
    text: 'Two new reception staff start on Monday and shadow Harbour Street.',
    people: [SARA],
    meta: 'Welcome thread',
    age: 2,
  },
  {
    id: 'evenings',
    rank: 'info',
    tool: 'Calendar',
    text: 'Evening slots at Mill Lane filled 14 of 15 places in the first week.',
    people: [AYO],
    meta: 'Mill Lane',
    age: 6,
  },
];

export const RANGES = [
  { label: '1 day', phrase: '1 day', days: 1 },
  { label: '3 days', phrase: '3 days', days: 3 },
  { label: '1 week', phrase: '7 days', days: 7 },
] as const;

export const TICK_MS = 34;
export const READ_TICKS = 5;
export const LEAD = TOOLS.length * READ_TICKS;

export const tokenize = (text: string): ReadonlyArray<string> => text.match(/\S+\s*/gu) ?? [];

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const initials = (name: string): string =>
  name
    .split(/\s+/u)
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase();

export const forRange = (range: number): ReadonlyArray<CatchUpUpdate> => {
  const days = RANGES[range]?.days ?? 3;
  return RANKS.flatMap((r) => UPDATES.filter((u) => u.rank === r.id && u.age <= days));
};

export const totalFor = (range: number) =>
  LEAD + forRange(range).reduce((n, u) => n + tokenize(u.text).length, 0);

export const wordsShown = (range: number, tick: number): ReadonlyArray<number> => {
  let left = Math.max(0, tick - LEAD);
  return forRange(range).map((u) => {
    const n = Math.min(left, tokenize(u.text).length);
    left -= n;
    return n;
  });
};
