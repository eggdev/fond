import * as BlockColors from '@repo/design-system/ui/block-colors';

export const DEFAULT_GOAL = 'Let patients join a waitlist for cancelled slots';
/** Two people work in parallel, so the plan takes half its effort in working days. */
export const TEAM = 2;
/** The plan starts Monday, November 16, 2026. */
const START = Date.UTC(2026, 10, 16);
export const DEADLINE_DAY = 15;
export const WORD_MS = 80;
export const SEND_MS = 450;

export type PlannerPerson = {
  readonly id: string;
  readonly name: string;
  readonly first: string;
  readonly initials: string;
  readonly color: 1 | 2 | 3 | 4 | 5;
};

export const PEOPLE: Readonly<globalThis.Record<string, PlannerPerson>> = {
  ines: { id: 'ines', name: 'Ines Varga', first: 'Ines', initials: 'IV', color: 1 },
  tomas: { id: 'tomas', name: 'Tomas Reyes', first: 'Tomas', initials: 'TR', color: 2 },
  noor: { id: 'noor', name: 'Noor Haddad', first: 'Noor', initials: 'NH', color: 3 },
  kofi: { id: 'kofi', name: 'Kofi Mensah', first: 'Kofi', initials: 'KM', color: 4 },
  lena: { id: 'lena', name: 'Lena Brandt', first: 'Lena', initials: 'LB', color: 5 },
  arjun: { id: 'arjun', name: 'Arjun Patel', first: 'Arjun', initials: 'AP', color: 2 },
};

export const PERSON_COLOR: Readonly<globalThis.Record<1 | 2 | 3 | 4 | 5, string>> = {
  1: BlockColors.hueColors.sky.fill,
  2: BlockColors.hueColors.green.fill,
  3: BlockColors.hueColors.orange.fill,
  4: BlockColors.hueColors.violet.fill,
  5: BlockColors.hueColors.pink.fill,
};

export type Alt = {
  readonly title: string;
  readonly days: number;
};

export type Template = {
  readonly id: string;
  readonly title: string;
  readonly days: number;
  readonly after: string | null;
  readonly owner: string;
  readonly alts: ReadonlyArray<Alt>;
};

const defaultPlan: ReadonlyArray<Template> = [
  {
    id: 'p1',
    title: 'Map how front desks fill a cancelled slot today',
    days: 2,
    after: null,
    owner: 'noor',
    alts: [
      { title: 'Sit with two front desks for a morning of cancellations', days: 1 },
      { title: "Review last month's cancelled slots and who filled them", days: 2 },
    ],
  },
  {
    id: 'p2',
    title: 'Store a waitlist per practitioner and visit type',
    days: 4,
    after: 'p1',
    owner: 'kofi',
    alts: [
      { title: 'Design the waitlist table and who may see it', days: 3 },
      { title: 'Prototype the waitlist on one practitioner', days: 2 },
    ],
  },
  {
    id: 'p3',
    title: 'Let patients join the waitlist from the booking page',
    days: 5,
    after: 'p2',
    owner: 'ines',
    alts: [
      { title: 'Add a join button to the booking page', days: 4 },
      { title: 'Let patients join from the confirmation email', days: 5 },
    ],
  },
  {
    id: 'p4',
    title: 'Text the first patient in line when a slot opens',
    days: 4,
    after: 'p2',
    owner: 'lena',
    alts: [
      { title: 'Send one text to the first patient when a slot opens', days: 3 },
      { title: 'Notify the whole waitlist and let the fastest reply win', days: 5 },
    ],
  },
  {
    id: 'p5',
    title: 'Give the slot to whoever replies yes first',
    days: 3,
    after: 'p4',
    owner: 'kofi',
    alts: [
      { title: 'Hold the slot for ten minutes after a yes', days: 2 },
      { title: 'Release the slot to the next patient on a no', days: 3 },
    ],
  },
  {
    id: 'p6',
    title: 'Pilot at Harbour Street and measure filled slots',
    days: 5,
    after: 'p5',
    owner: 'tomas',
    alts: [
      { title: 'Run a two-week pilot at Harbour Street', days: 5 },
      { title: 'Pilot at Harbour Street and compare no-shows', days: 6 },
    ],
  },
];

export const planFor = (goal: string): ReadonlyArray<Template> => {
  if (goal.trim().toLowerCase() === DEFAULT_GOAL.toLowerCase()) {
    return defaultPlan;
  }
  const phrase = goal
    .trim()
    .replace(/[.!?]+$/u, '')
    .replace(/^./u, (c) => c.toLowerCase())
    .slice(0, 44)
    .trim();
  return [
    {
      id: 'p1',
      title: `Find out how clinics handle "${phrase}" today`,
      days: 2,
      after: null,
      owner: 'noor',
      alts: [
        { title: `Interview two front desks about "${phrase}"`, days: 1 },
        { title: "Read last month's requests on the same topic", days: 2 },
      ],
    },
    {
      id: 'p2',
      title: 'Write down the rules and the data the change needs',
      days: 3,
      after: 'p1',
      owner: 'kofi',
      alts: [
        { title: 'Sketch the screens and the data in one page', days: 2 },
        { title: 'List the edge cases with a practitioner', days: 3 },
      ],
    },
    {
      id: 'p3',
      title: 'Build the first version behind a setting',
      days: 5,
      after: 'p2',
      owner: 'ines',
      alts: [
        { title: 'Build the smallest slice that works end to end', days: 4 },
        { title: 'Build it for one clinic first', days: 5 },
      ],
    },
    {
      id: 'p4',
      title: 'Add messages and reminders where patients see it',
      days: 4,
      after: 'p2',
      owner: 'lena',
      alts: [
        { title: 'Write the texts and emails patients receive', days: 3 },
        { title: 'Add a reminder the day before', days: 4 },
      ],
    },
    {
      id: 'p5',
      title: 'Test with two clinics and fix what they find',
      days: 3,
      after: 'p4',
      owner: 'kofi',
      alts: [
        { title: 'Watch two front desks use it for a day', days: 2 },
        { title: 'Run a test week and log every snag', days: 3 },
      ],
    },
    {
      id: 'p6',
      title: 'Pilot at Harbour Street and measure the result',
      days: 5,
      after: 'p5',
      owner: 'tomas',
      alts: [
        { title: 'Run a two-week pilot and compare the numbers', days: 5 },
        { title: 'Pilot at Harbour Street and gather feedback', days: 6 },
      ],
    },
  ];
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The date of the nth working day (1 is the start day). */
export const workingDay = (n: number) => {
  const day = Math.max(1, n) - 1;
  const offset = Math.floor(day / 5) * 7 + (day % 5);
  const d = new Date(START + offset * 86_400_000);
  return `${MONTHS[d.getUTCMonth()] ?? 'Nov'} ${d.getUTCDate()}`;
};

export const wordsOf = (title: string) => title.split(' ').filter(Boolean);
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const moveItem = <T>(list: ReadonlyArray<T>, from: number, to: number): T[] => {
  const next = [...list];
  const [taken] = next.splice(from, 1);
  if (taken !== undefined) {
    next.splice(Math.max(0, Math.min(next.length, to)), 0, taken);
  }
  return next;
};
